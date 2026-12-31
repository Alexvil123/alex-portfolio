// The crew: dots from the kolam build the page while you watch. A dot draws a frame, the content fills it, and the dot moves on.
// Two of them carry a name, because that is how the work is done here: Alex decides what goes where, Claude builds it.
// Without this file, or when the system asks for less motion, the page is simply there.
(() => {
  const root = document.documentElement;
  if (!root.classList.contains('crew')) return; // set in <head>, unless less motion is wanted
  const $ = (selector, el = document) => el.querySelector(selector);
  const $$ = (selector, el = document) => [...el.querySelectorAll(selector)];
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const soft = (t) => 1 - (1 - t) ** 3;
  const both = (t) => t * t * (3 - 2 * t);
  const some = (lo, hi) => lo + Math.random() * (hi - lo);
  const small = innerWidth <= 860;

  // ---------- What gets built ----------
  const BLOCKS = {
    Heading: '.name, .more h2, .about h2, .contact h2',
    Lead: '.band .lead, .about .lead',
    Text: '.tell > p:not(.lead), .agency-words .big, .godown-more .big, .about-words > p:not(.lead)',
    Facts: '.band .facts-list, .about .facts-list',
    Window: '.window', Phone: '.screens .phone, .godown-more .phone', Map: '.map', Invoices: '.crop', Project: '.builds article', Note: '.points > div',
    Rule: '.guard', Talk: '.ask', Theme: '.theme', Speed: '.speed', Photo: '.me', Search: '.finder', Email: '.mail', Buttons: '.contact .actions', Project_: '.places a',
  };
  for (const [label, selector] of Object.entries(BLOCKS)) $$(selector).forEach((el) => { el.dataset.crew ||= label.replace('_', ''); });
  $$('[data-crew]').forEach((el) => { if (getComputedStyle(el).display === 'contents') { [...el.children].forEach((child) => { child.dataset.crew ||= el.dataset.crew; }); el.removeAttribute('data-crew'); } }); // on a phone the search panel has no box of its own: its parts do
  const blocks = $$('[data-crew]');
  const QUIET = new Set(['Lead', 'Text', 'Facts', 'Talk', 'Note', 'Theme']); // blocks in a tight column: a label would cover the line above

  // ---------- The layer they work on ----------
  const canvas = Object.assign(document.createElement('canvas'), { className: 'crew-layer' });
  const frames = Object.assign(document.createElement('div'), { className: 'crew-frames' });
  const home = $('.crew-home');
  [canvas, frames].forEach((el) => { el.setAttribute('aria-hidden', 'true'); document.body.append(el); });
  const pen = canvas.getContext('2d');
  let W = 0, H = 0, scale = 1;
  const fit = () => {
    W = innerWidth; H = innerHeight; scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);
  };
  fit();
  addEventListener('resize', fit);

  // ---------- The hands ----------
  const NAMES = { Alex: ['#ffb31a', '#0f1c2e'], Claude: ['#2f6fb5', '#ffffff'] };
  const COLOURS = ['#ffb31a', '#ffb31a', '#ffb31a', '#5b9ce0', '#5b9ce0', '#ffd98a'];
  const nest = () => { const r = home?.getBoundingClientRect(); return r?.width ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: W - 40, y: H - 40 }; };
  const hand = (name) => ({ name, verb: '', x: 0, y: 0, vx: 0, vy: 0, alpha: 0, want: 0, busy: false, home: true, stiff: some(70, 120), size: name ? 0 : some(2.3, 4.1), colour: name ? NAMES[name][0] : COLOURS[Math.floor(Math.random() * COLOURS.length)], to: null });
  const named = { Alex: hand('Alex'), Claude: hand('Claude') };
  const hands = [...Array.from({ length: small ? 22 : 46 }, () => hand()), named.Alex, named.Claude];
  const place = (h) => { const n = nest(); h.x = n.x + some(-10, 10); h.y = n.y + some(-10, 10); h.vx = h.vy = 0; };
  hands.forEach(place);
  const call = (h, to, want = 1) => { h.hold = null; if (h.home) { place(h); h.vx = some(-260, 60); h.vy = some(-420, -60); } h.home = false; h.busy = true; h.want = want; h.to = to; return h; };
  const release = (h, after = 0) => { if (!h) return; h.busy = false; h.hold = null; h.verb = ''; h.rest = after; h.to = null; };
  const nearest = (x, y) => { let best = null, least = 1e12; for (const h of hands) { if (h.busy || h.name) continue; const d = h.home ? 4e5 : (h.x - x) ** 2 + (h.y - y) ** 2; if (d < least) { least = d; best = h; } } return best; };
  const fly = (h, dt, now) => {
    const s = dt / 1000;
    let goal = h.to?.(h, now), stiff = h.stiff;
    if (!goal) {
      if (h.home) return;
      if (h.rest > 0) { h.rest -= dt; goal = h.hold || { x: h.x, y: h.y }; } else { goal = nest(); stiff *= 0.45; if (Math.hypot(goal.x - h.x, goal.y - h.y) < 26) { h.want = 0; if (h.alpha < 0.06) { h.home = true; h.alpha = 0; return; } } }
    }
    if (goal.glue) { h.vx = (goal.x - h.x) / s; h.vy = (goal.y - h.y) / s; h.x = goal.x; h.y = goal.y; } else {
      const k = goal.stiff || stiff, c = 2 * Math.sqrt(k) * 0.82;
      h.vx += (k * (goal.x - h.x) - c * h.vx) * s; h.vy += (k * (goal.y - h.y) - c * h.vy) * s;
      h.x += h.vx * s; h.y += h.vy * s;
    }
    h.alpha += (h.want - h.alpha) * (1 - Math.exp(-dt / 90));
  };
  const draw = (h) => {
    if (h.alpha < 0.02) return;
    pen.globalAlpha = h.alpha;
    const speed = Math.hypot(h.vx, h.vy), trail = Math.min(46, speed * 0.034);
    if (trail > 3) {
      const tx = h.x - (h.vx / speed) * trail, ty = h.y - (h.vy / speed) * trail, g = pen.createLinearGradient(h.x, h.y, tx, ty);
      g.addColorStop(0, h.colour + 'b0'); g.addColorStop(1, h.colour + '00');
      pen.strokeStyle = g; pen.lineWidth = h.name ? 4 : h.size * 1.7; pen.lineCap = 'round'; pen.beginPath(); pen.moveTo(h.x, h.y); pen.lineTo(tx, ty); pen.stroke();
    }
    pen.fillStyle = h.colour;
    if (!h.name) { pen.beginPath(); pen.arc(h.x, h.y, h.size, 0, 7); pen.fill(); return; }
    const [, ink] = NAMES[h.name], x = h.x, y = h.y;
    if (y > H || y < -18) return; // out of the picture: no name tag without its hand
    pen.beginPath(); pen.moveTo(x, y); pen.lineTo(x + 6, y + 18); pen.lineTo(x + 9.2, y + 10.2); pen.lineTo(x + 17, y + 7.2); pen.closePath();
    pen.lineJoin = 'round'; pen.lineWidth = 2.4; pen.strokeStyle = '#ffffff'; pen.stroke(); pen.fill();
    pen.font = `700 13px ${getFont()}`; const a = pen.measureText(h.name).width; pen.font = `500 13px ${getFont()}`; const b = h.verb ? pen.measureText(h.verb).width + 7 : 0;
    const left = Math.min(x + 13, W - a - b - 22), top = Math.min(y + 17, H - 26);
    pen.beginPath(); pen.roundRect(left, top, a + b + 18, 23, 7); pen.fill();
    pen.fillStyle = ink; pen.textBaseline = 'middle'; pen.font = `700 13px ${getFont()}`; pen.fillText(h.name, left + 9, top + 12.5);
    if (h.verb) { pen.font = `500 13px ${getFont()}`; pen.globalAlpha = h.alpha * 0.86; pen.fillText(h.verb, left + 16 + a, top + 12.5); }
  };
  let font = ''; const getFont = () => (font ||= getComputedStyle(document.body).fontFamily);

  // ---------- One job: frame, fill, done ----------
  const jobs = new Set();
  const EDGE = 24; // so much of a block has to be on screen before it is filled
  const CALL = 210, DRAW = 270, FILL = 560, LEAVE = 280;
  const finish = (el) => { el.classList.add('built'); el.classList.remove('filling'); el.style.removeProperty('--fill'); countUp(el, 1); el.dispatchEvent(new Event('built')); };
  const numbers = (el) => $$('[data-count]', el).concat(el.dataset.count ? [el] : []);
  const countUp = (el, p) => numbers(el).forEach((n) => { const text = (n.dataset.before || '') + Math.round(n.dataset.count * soft(p)) + (n.dataset.after || ''); if (n.textContent !== text) n.textContent = text; });
  const build = (el, { wait = 0, who = null, helper = null, pace = 1 } = {}) => {
    if (el.classList.contains('built') || el.building) return;
    el.building = true;
    jobs.add({ el, label: el.dataset.crew, t: -wait, who, helper, pace, frame: null, crew: [], bare: el.matches('.map') });
  };
  const step = (job, dt, now) => {
    const { el, pace } = job;
    job.t += dt;
    if (job.t < 0) return true;
    const r = job.r, gone = r.bottom < -40 || r.top > H * 1.7;
    if (!job.filled && job.t / pace > CALL + DRAW * 0.7 && r.top > H - EDGE && !gone) { // the frame is drawn, the reader is not here yet: wait below the edge
      job.t -= dt; job.held = (job.held || 0) + dt;
      if (job.held > 1400) { job.frame?.remove(); if (job.pen) release(job.pen); el.building = el.queued = false; watch.observe(el); return false; }
    }
    const t = job.t / pace;
    if (!job.pen && !job.frame) {
      job.pen = job.who && !named[job.who].busy ? named[job.who] : nearest(r.left, r.top);
      if (job.pen) { if (job.pen.name) job.pen.verb = 'placing'; call(job.pen, () => ({ x: r.left, y: r.top })); }
    }
    if (t < CALL && !gone) { if (job.pen) job.pen.to = () => ({ x: r.left, y: r.top, stiff: 190 }); return true; }
    if (!job.frame) {
      const f = job.frame = document.createElement('div');
      f.className = 'crew-frame';
      if (!QUIET.has(job.label)) f.append(Object.assign(document.createElement('b'), { textContent: job.label }));
      if (r.width > 260 && r.height > 180) f.append(Object.assign(document.createElement('i'), { textContent: `${Math.round(r.width)} × ${Math.round(r.height)}` }));
      const style = getComputedStyle(el); ['--pen', '--pen-ink'].forEach((name) => f.style.setProperty(name, style.getPropertyValue(name)));
      frames.append(f);
    }
    const p = both(clamp((t - CALL) / DRAW)), q = clamp((t - CALL - DRAW * 0.72) / FILL), out = clamp((t - CALL - DRAW * 0.72 - FILL) / LEAVE), f = job.frame.style;
    f.left = `${(r.left + scrollX).toFixed(1)}px`; f.top = `${(r.top + scrollY).toFixed(1)}px`; f.width = `${(r.width * p).toFixed(1)}px`; f.height = `${(r.height * p).toFixed(1)}px`;
    f.opacity = (1 - out).toFixed(3); f.setProperty('--glass', (0.16 * (1 - q)).toFixed(3));
    if (p < 1 && job.pen) job.pen.to = () => ({ x: r.left + r.width * p, y: r.top + r.height * p, glue: t - CALL > 60, stiff: 400 });
    if (q > 0 && !job.filled) {
      job.filled = true;
      if (!job.bare) el.classList.add('filling');
      const n = Math.min(small ? 2 : 5, 1 + Math.floor((r.width * r.height) / 60000));
      if (job.pen && !job.pen.name) { job.crew.push(job.pen); }
      if (job.helper && !named[job.helper].busy) { const h = call(named[job.helper], null); h.verb = 'building'; job.crew.unshift(h); job.lead = h; }
      while (job.crew.length < n) { const h = nearest(r.left + r.width * Math.random(), r.top + r.height * Math.random()); if (!h) break; call(h, null); job.crew.push(h); }
      job.crew.forEach((h, i) => { const lane = h.name ? 0.5 : (i + 0.5) / job.crew.length, sway = some(0, 6); h.to = (_, at) => ({ x: job.box.left + job.box.width * clamp(job.q * 1.06), y: job.box.top + job.box.height * clamp(lane + 0.1 * Math.sin(at / 130 + sway)), stiff: 150 }); });
    }
    job.box = r; job.q = q;
    if (job.filled && !job.bare && !job.done) el.style.setProperty('--fill', soft(q).toFixed(4));
    if (job.filled) countUp(el, q);
    if (q >= 1 && !job.done) {
      job.done = true; finish(el);
      job.crew.forEach((h) => release(h, some(0, 160)));
      if (job.pen?.name) { job.pen.verb = 'checked'; const h = job.pen; h.to = () => ({ x: job.box.left + Math.min(job.box.width - 20, job.box.width * 0.86), y: job.box.top + job.box.height * 0.8 }); setTimeout(() => release(h), small ? 420 : 640); }
    }
    if (gone && !job.done) { job.done = true; finish(el); job.crew.forEach((h) => release(h)); if (job.pen) release(job.pen); }
    if (out >= 1 || (gone && job.done)) { job.frame.remove(); if (job.pen && !job.pen.name && !job.crew.includes(job.pen)) release(job.pen); return false; }
    return true;
  };

  // ---------- One clock ----------
  let running = 0, last = 0, empty = true;
  const extra = new Set(); // scenes with their own timing: the opening and the last kolam
  const tick = (now) => {
    const dt = clamp(now - last, 1, 120); last = now;
    for (const e of [...extra]) if (!e(now, dt)) extra.delete(e);
    for (const j of jobs) j.r = j.el.getBoundingClientRect(); // first measure everything, then change it
    for (const j of [...jobs]) if (!step(j, dt, now)) jobs.delete(j);
    for (let left = dt; left > 0.5; left -= 16) hands.forEach((h) => fly(h, Math.min(16, left), now));
    const seen = hands.some((h) => h.alpha > 0.02);
    if (seen || !empty) { pen.setTransform(scale, 0, 0, scale, 0, 0); pen.clearRect(0, 0, W, H); pen.globalAlpha = 1; hands.forEach(draw); pen.globalAlpha = 1; empty = !seen; }
    running = seen || !empty || jobs.size || extra.size || hands.some((h) => !h.home) ? requestAnimationFrame(tick) : 0;
  };
  const wake = () => { if (!running) { last = performance.now(); running = requestAnimationFrame(tick); } };

  // ---------- On the way down ----------
  const way = () => { const p = clamp(scrollY / Math.max(1, root.scrollHeight - innerHeight)); home?.style.setProperty('--way', p.toFixed(4)); home?.classList.toggle('over', p > 0.975 || (small && scrollY < H * 0.3)); }; // on a phone's first screen it would sit on the buttons
  way();
  // Blocks that come into view together are one piece of work: Alex places the first, Claude fills the biggest, dots do the rest.
  let speed = 0, lastY = scrollY, lastT = performance.now(), queue = [], soon = 0;
  addEventListener('scroll', () => {
    const now = performance.now(); if (now - lastT > 24) { speed = Math.abs(scrollY - lastY) / (now - lastT); lastY = scrollY; lastT = now; }
    way();
  }, { passive: true });
  const start = () => {
    soon = 0;
    const now = speedNow(), fast = now > 3.2;
    const work = queue.filter((el) => !el.classList.contains('built') && !el.building).map((el) => ({ el, r: el.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left);
    queue = [];
    const quick = clamp(1.05 - now * 0.24, 0.5, 1); // the faster you go, the faster they work
    const area = ({ r }) => r.width * r.height, big = work.reduce((a, b) => (!a || area(b) > area(a) ? b : a), null);
    work.forEach(({ el, r }, i) => {
      if (fast || r.bottom < 0) { finish(el); return; } // rushed past: it is there already
      build(el, { pace: quick, wait: Math.min(i * 70, 350) * quick, who: i === 0 ? 'Alex' : null, helper: el === big?.el ? 'Claude' : null });
    });
    if (jobs.size) wake();
  };
  const speedNow = () => (performance.now() - lastT < 160 ? speed : 0);
  const take = (el) => { watch.unobserve(el); ahead.unobserve(el); if (el.queued || el.building || el.classList.contains('built')) return; el.queued = true; queue.push(el); if (!soon) soon = setTimeout(start, 30); };
  const watch = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting) take(e.target); else if (e.boundingClientRect.bottom < 0) { watch.unobserve(e.target); ahead.unobserve(e.target); finish(e.target); } }), { rootMargin: `0px 0px -${EDGE}px 0px` });
  const ahead = new IntersectionObserver((entries) => entries.forEach((e) => { if (e.isIntersecting && speedNow() > 0.6) take(e.target); }), { rootMargin: '0px 0px 50% 0px' }); // someone on the move: frames are drawn before the block comes into view
  document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-crew]:not(.built)'); if (el) finish(el); });
  addEventListener('beforeprint', () => blocks.forEach(finish));

  // ---------- The opening ----------
  const first = $('.first'), giant = $('.giant'), badge = $('.brand svg');
  const hero = first ? $$('[data-crew]', first).filter((el) => !el.closest('.places')) : [];
  let here = hero; // on a phone some of them lie below the first screen: those are built on the way down, like the rest
  const lookOut = () => blocks.forEach((el) => { if (here.includes(el) || el.classList.contains('built') || el.building) return; watch.observe(el); ahead.observe(el); });
  const opened = () => { root.classList.add('open', 'ready', 'floor-drawn'); lookOut(); };
  const instantly = () => { hero.forEach(finish); opened(); document.dispatchEvent(new Event('crew-ready')); };

  let arrived = false; // the letters and the photo are there
  const opening = () => {
    const mark = badge.cloneNode(true), cx = W / 2, cy = H * 0.46, size = small ? 104 : 140, began = performance.now();
    mark.classList.add('crew-mark'); mark.style.cssText = `width:${size}px;height:${size}px;left:${cx - size / 2}px;top:${cy - size / 2}px`;
    $('path', mark).setAttribute('pathLength', '1'); document.body.append(mark);
    const line = giant.cloneNode(true); line.classList.add('outline'); line.removeAttribute('data-crew'); line.setAttribute('aria-hidden', 'true'); giant.before(line);
    // From every side to a ring around the mark
    hands.forEach((h, i) => {
      if (h.name) return;
      const a = some(0, Math.PI * 2), far = Math.hypot(W, H) * 0.56, ring = [0.86, 1.14, 1.46][i % 3] * size, turn = (i / hands.length) * Math.PI * 2 * 3, tilt = [0.5, 0.42, 0.36][i % 3], pace = [1.9, 1.45, 1.1][i % 3];
      h.x = cx + Math.cos(a) * far; h.y = cy + Math.sin(a) * far; h.vx = -Math.sin(a) * 700; h.vy = Math.cos(a) * 700; h.home = false; h.busy = true; h.want = 1; h.stiff = some(48, 82);
      h.to = (_, now) => { const b = turn + ((now - began) / 1000) * pace; return { x: cx + Math.cos(b) * ring, y: cy + Math.sin(b) * ring * tilt }; };
    });
    let left = false, went = 0, sent = false, done = false, floor = false;
    const skip = () => { if (!done) { done = true; here.forEach((el) => { if (!el.classList.contains('built') && !el.building) finish(el); }); lookOut(); } };
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach((type) => addEventListener(type, skip, { once: true, passive: true })); // never in the way of someone who wants to go on
    addEventListener('scroll', () => { if (scrollY > 40) skip(); }, { passive: true });
    extra.add((now) => {
      const t = now - began;
      mark.style.setProperty('--line', (1 - both(clamp((t - 240) / 560))).toFixed(4)); mark.style.setProperty('--dots', soft(clamp((t - 620) / 260)).toFixed(4));
      if (((t > 960 && arrived) || done) && !left) { // the mark takes its place in the corner, the dots go to work
        left = true; went = now;
        if (!done) here = hero.filter((el) => el.getBoundingClientRect().top < H - EDGE);
        const to = badge.getBoundingClientRect();
        mark.animate([{ transform: 'none' }, { transform: `translate(${to.left + to.width / 2 - cx}px, ${to.top + to.height / 2 - cy}px) scale(${to.width / size})` }], { duration: done ? 1 : 620, easing: 'cubic-bezier(.5, 0, .1, 1)', fill: 'forwards' }).finished.then(() => { root.classList.add('named'); mark.remove(); });
        const boxes = here.map((el) => el.getBoundingClientRect());
        hands.forEach((h, i) => {
          if (h.name) return;
          const r = boxes[i % boxes.length], edge = i % 4, along = Math.random(), x = r.left + r.width * (edge < 2 ? along : edge - 2), y = r.top + r.height * (edge < 2 ? edge : along);
          h.busy = false; h.to = null; h.stiff = some(70, 120); h.rest = some(420, 1100); h.hold = { x: clamp(x, 8, W - 8), y: clamp(y, 8, H - 8), stiff: some(46, 80) };
        });
        const order = { Name: 0, Photo: 70, Intro: 150, 'In use': 210, Numbers: 300 };
        here.forEach((el) => build(el, { wait: order[el.dataset.crew] || 0, who: el === giant ? 'Alex' : null, helper: el.dataset.crew === 'Photo' ? 'Claude' : null, pace: el === giant || el.dataset.crew === 'Photo' ? 1.25 : 1 }));
        root.classList.add('building');
      }
      if (left && now - went > 740 && !floor) { floor = true; root.classList.add('floor-drawn'); }
      if (left && !sent && here.every((el) => el.classList.contains('built'))) { sent = true; line.classList.add('gone'); setTimeout(() => line.remove(), 500); opened(); document.dispatchEvent(new Event('crew-ready')); }
      return !sent;
    });
    wake();
  };

  // ---------- The end: every dot takes its place in the kolam ----------
  const end = $('.end'), last_ = end && $('.floor', end);
  if (last_) {
    const spots = $$('circle', last_);
    new IntersectionObserver(([e], io) => {
      if (!e.isIntersecting || !root.classList.contains('open')) return;
      io.disconnect(); end.classList.add('crewed');
      const dots = hands.filter((h) => !h.name), order = spots.map((c) => ({ c, r: +getComputedStyle(c).getPropertyValue('--r') || 0 })).sort((a, b) => a.r - b.r);
      const began = performance.now(); let landed = 0;
      order.forEach(({ c }, i) => {
        const at = began + i * 26; let h = null;
        extra.add((now) => {
          if (now < at) return true;
          const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
          if (!h) { h = dots[i % dots.length]; if (h.spot) { c.classList.add('lit'); landed++; return false; } h.spot = true; h.rest = 0; call(h, null); h.stiff = some(40, 70); h.to = () => { const b = c.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; }; }
          if (Math.hypot(h.x - x, h.y - y) < 7 || now - at > 1700) { c.classList.add('lit'); h.want = 0; h.busy = false; h.to = null; h.alpha = 0; h.home = true; h.spot = false; place(h); landed++; return false; }
          return true;
        });
      });
      wake();
    }, { threshold: 0.35 }).observe(end);
  }

  // ---------- Start ----------
  const ready = () => {
    if (scrollY > innerHeight * 0.4 || !first || !badge) { root.classList.add('named'); instantly(); return; }
    opening();
  };
  // The mark needs neither the font nor the photo, so it is drawn at once; the name waits for both, but never long.
  Promise.race([Promise.all([document.fonts ? document.fonts.load('800 40px "Anek Latin"') : 0, $('.portrait')?.decode?.().catch(() => {})]), new Promise((r) => setTimeout(r, 1800))]).catch(() => {}).then(() => { arrived = true; });
  window.openedAt = performance.now();
  ready();
  window.crew = { hands, jobs, build };
})();
