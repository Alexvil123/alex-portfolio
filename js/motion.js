// Everything that moves with the scroll. Without this file, or when the system asks for less motion,
// the page shows its finished state and Zyra stays on the first screen.
(() => {
  const root = document.documentElement;
  const $ = (selector, el = document) => el.querySelector(selector);
  const $$ = (selector, el = document) => [...el.querySelectorAll(selector)];
  const stage = $('.stage');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
    stage?.classList.add('landed');
    return;
  }
  root.classList.add('moves');

  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = (t) => t * t * (3 - 2 * t);
  // Where an element sits on the page, before any motion is applied to it.
  const spot = (el) => {
    let x = 0, y = 0;
    for (let e = el; e; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; if (e !== el) { x += e.clientLeft; y += e.clientTop; } }
    return { x, y, w: el.offsetWidth, h: el.offsetHeight };
  };

  // ---------- One clock for the page ----------
  // track(el, from, to, set): set(0…1) while the page scrolls from `from` to `to`.
  // A number is the height on screen of the element's top edge (1 = bottom of the window, 0 = top); a function gives the scroll position itself.
  let vw = innerWidth, vh = innerHeight, bottom = 0;
  const tracks = [];
  const track = (el, from, to, set) => { if (el) tracks.push({ el, from, to, set, p: -1 }); };
  const measure = () => {
    bottom = root.scrollHeight - vh;
    measureZyra();
    for (const t of tracks) {
      const s = spot(t.el), at = (v) => (typeof v === 'function' ? v(s) : s.y - vh * v);
      t.b = Math.min(at(t.to), bottom - 4);
      t.a = Math.min(at(t.from), t.b - 60);
    }
  };

  // A mouse wheel moves in steps; the page glides after it. Touch, trackpads, keys and the scrollbar stay as they are.
  const glide = { to: null, at: 0 };
  addEventListener('wheel', (e) => {
    const notch = Math.abs(e.deltaY) >= 50 && Math.abs(e.wheelDeltaY || 0) % 120 === 0;
    if (e.ctrlKey || e.shiftKey || !e.cancelable || !notch) { glide.to = null; return; }
    e.preventDefault();
    const step = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * vh : e.deltaY;
    if (glide.to === null) { glide.to = scrollY; glide.at = scrollY; }
    glide.to = clamp(glide.to + step, 0, bottom);
    wake();
  }, { passive: false });
  const slide = (dt) => {
    if (glide.to === null) return;
    if (Math.abs(scrollY - glide.at) > 3) { glide.to = null; return; } // a key, a link or the scrollbar took over
    glide.at += (glide.to - glide.at) * (1 - Math.exp(-dt / 115));
    if (Math.abs(glide.to - glide.at) < 0.5) { glide.at = glide.to; glide.to = null; }
    scrollTo({ top: glide.at, behavior: 'instant' });
  };

  let running = 0, last = 0, awake = 0;
  const frame = (now) => {
    const dt = clamp(now - last, 1, 64);
    last = now;
    slide(dt);
    const y = scrollY;
    for (const t of tracks) {
      const p = clamp((y - t.a) / (t.b - t.a));
      if (p !== t.p) { t.p = p; t.set(p); }
    }
    const flying = moveZyra(dt, y), filling = fillFloor(now);
    running = flying || filling || glide.to !== null || now < awake ? requestAnimationFrame(frame) : 0;
  };
  const wake = () => {
    awake = performance.now() + 200;
    if (!running) { last = performance.now(); running = requestAnimationFrame(frame); }
  };
  addEventListener('scroll', wake, { passive: true });

  // ---------- Zyra goes to work ----------
  // Home is the kolam on the first screen. On large screens the scroll flies her into her own app window;
  // on phones she drops into it. At the end of the page she lands on the second kolam.
  const canvas = $('#zyra'), dock = $('.dock'), finish = $('.end'), picture = $('.window img'), bubble = $('#bubble');
  const place = {};
  let live = false, at = 'road', flight = 0, rest = null, still = 0, lastY = -1, drop = null, take = 0, land = 1, talking = 0;
  const wide = () => vw > 860;
  const show = (state, reaction) => { if (performance.now() > talking) window.zyra?.pose(state, reaction); }; // never over a conversation

  function measureZyra() {
    if (!canvas || !dock || !finish) return;
    for (const [name, el] of [['home', canvas], ['dock', dock], ['end', finish]]) {
      const s = spot(el);
      place[name] = { x: s.x + s.w / 2, y: s.y + s.h / 2, size: s.w };
    }
    take = vh * 0.09;
    land = Math.max(place.dock.y - vh * 0.54, take + vh * 0.5);
  }
  const put = (x, y, size) => {
    const h = place.home;
    canvas.style.transform = `translate(${(x - size / 2 - h.x + h.size / 2).toFixed(2)}px, ${(y - size / 2 - h.y + h.size / 2).toFixed(2)}px) scale(${(size / h.size).toFixed(4)})`;
  };
  const fly = () => {
    const { home, dock: seat } = place, e = ease(flight), arc = Math.sin(Math.PI * e), m = window.zyra.motion;
    put(mix(home.x, seat.x, e) + arc * Math.min(100, vw * 0.055), mix(home.y, seat.y, e) - arc * vh * 0.05, mix(home.size, seat.size, e) * (1 + arc * 0.08));
    m.spin = Math.PI * 2 * ease(clamp((flight - 0.06) / 0.86));
    m.lean = -Math.sin(Math.PI * 2 * e) * 0.24;
    m.squash = 0;
    m.shade = clamp(1 - flight * 9) + clamp(flight * 9 - 8);
    m.light = flight > 0.5 ? 1 : 0;
    bubble.style.setProperty('--away', flight.toFixed(3));
  };
  const settle = () => { // the page changed its shape while she was sitting still
    if (!live || drop) return;
    if (at === 'road') fly(); else put(place[at].x, place[at].y, place[at].size);
  };
  const seat = () => (at === 'road' ? (flight < 0.5 ? place.home : place.dock) : place[at]);
  const seen = (p, y, part) => y + vh > p.y + p.size * (part - 0.5) && y < p.y - p.size * (part - 0.5);
  const fall = (height, wait = 0, time = 540) => {
    drop = { t: -wait, height, time, landed: false };
    window.zyra.motion.light = seat() === place.dock ? 1 : 0;
    put(seat().x, seat().y - height, seat().size); // out of sight until the fall begins
    show('idle', 'greeting');
  };
  const touchDown = () => {
    if (at === 'end') { finish.classList.add('landed'); show('idle', 'success'); setTimeout(() => at === 'end' && show('idle', 'calm'), 2600); }
    else if (seat() === place.dock) show('listening', 'calm');
    else { stage.classList.add('landed'); show('idle', 'greeting'); }
  };
  function moveZyra(dt, y) {
    if (!live) return false;
    const m = window.zyra.motion;
    // Where should she be?
    let want = wide() ? 'road' : at === 'road' ? (flight < 0.5 ? 'home' : 'dock') : at;
    if (seen(place.end, y, 0.5) || (at === 'end' && seen(place.end, y, 0))) want = 'end';
    else if (!wide()) want = seen(place.dock, y, 0.55) ? 'dock' : seen(place.home, y, 0.4) ? 'home' : want;
    // On the road she follows the scroll. When it stops half way she doesn't hang in the air: she flies on, or back home.
    const way = clamp((y - take) / (land - take));
    still = y === lastY ? still + dt : 0;
    lastY = y;
    if (way === 0 || way === 1 || (rest === 1 && way < 0.45) || (rest === 0 && way > 0.6)) rest = null;
    else if (rest === null && still > 160) rest = way > 0.6 ? 1 : 0;
    const goal = rest ?? way;
    if (want !== at) {
      const from = at;
      at = want; drop = null; canvas.style.opacity = ''; m.squash = m.lean = 0;
      if (want === 'road') { flight = goal; fly(); show(flight < 1 ? 'idle' : 'listening', 'calm'); }
      else if (from === 'road' && want !== 'end') put(place[want].x, place[want].y, place[want].size); // the window became narrow: same seat
      else fall(want === 'end' ? place.end.y - y + place.end.size : place[want].size * 0.9);
    }
    if (drop && at === 'road' && way > 0.03) { drop = null; stage.classList.add('landed'); } // scrolled before she landed
    if (drop) {
      if (!root.classList.contains('ready')) return true;
      drop.t += dt;
      const q = clamp(drop.t / drop.time), after = drop.t - drop.time, p = seat();
      put(p.x, p.y - drop.height * (1 - q * q), p.size);
      m.spin = -Math.PI * 2 * (1 - q) * (1 - q);
      m.lean = 0;
      m.squash = after > 0 ? 0.19 * Math.exp(-after / 130) * Math.cos(after / 80) : 0;
      m.shade = q ** 5;
      m.fast = true;
      if (at === 'dock') canvas.style.opacity = clamp(q * 4);
      if (after >= 0 && !drop.landed) { drop.landed = true; touchDown(); }
      if (after > 800) { drop = null; m.squash = 0; m.fast = false; }
      return true;
    }
    if (at !== 'road') { m.fast = false; return false; }
    if (flight !== goal) {
      const before = flight, most = dt / 420; // the whole way takes her at least 0.42 s
      flight += clamp((goal - flight) * (1 - Math.exp(-dt / 70)), -most, most);
      if (Math.abs(goal - flight) < 0.0008) flight = goal;
      fly();
      m.fast = flight > 0 && flight < 1;
      if (flight === 1) show('listening', 'calm');
      else if (flight === 0) show('idle', 'calm');
      else if (before === 0 || before === 1) show('idle', 'greeting');
      return true;
    }
    m.fast = false;
    return rest === null && way > 0 && way < 1; // wait and see whether the scroll goes on
  }
  if (canvas && dock && finish) {
    const withHer = picture.getAttribute('src'), without = picture.dataset.empty;
    document.addEventListener('zyra', ({ detail }) => {
      if (detail && live) return;
      live = detail;
      root.classList.toggle('travels', live);
      if (!live) { picture.src = withHer; canvas.style.transform = ''; stage.classList.add('landed'); return; } // the still pictures take over
      const empty = new Image();
      empty.src = without;
      empty.decode().then(() => { if (live) picture.src = without; }).catch(() => {});
      measure();
      at = wide() ? 'road' : 'home';
      flight = wide() ? clamp((scrollY - take) / (land - take)) : 0;
      if (scrollY < place.home.y && flight < 0.03) fall(place.home.y - scrollY + place.home.size, Math.max(0, 560 - (performance.now() - (window.openedAt || performance.now()))));
      else { stage.classList.add('landed'); if (wide()) fly(); }
      wake();
    });
    for (const kind of ['beforeprint', 'afterprint']) addEventListener(kind, () => { if (live) picture.src = kind === 'beforeprint' ? withHer : without; });
    // Someone talks to her on the first screen while she is away: go back to her.
    document.addEventListener('zyra-called', () => {
      talking = performance.now() + 6500;
      if (at === 'road' && flight > 0.02) scrollTo({ top: 0, behavior: 'smooth' });
    });
    // At the end she watches what you are about to do.
    $$('.mail a, .actions > *').forEach((el) => {
      for (const kind of ['pointerenter', 'focus']) el.addEventListener(kind, () => at === 'end' && !drop && show('idle', 'greeting'));
      for (const kind of ['pointerleave', 'blur']) el.addEventListener(kind, () => at === 'end' && !drop && show('idle', 'calm'));
    });
  }

  // ---------- Headings open up from narrow to wide ----------
  const headings = $$('.name, .more h2, .about h2, .contact h2').map((el) => ({ el, text: el.textContent.trim(), full: 100, lines: [], shown: '' }));
  const span = (className, ...inside) => { const s = document.createElement('span'); s.className = className; s.append(...inside); return s; };
  const breakLines = () => headings.forEach((h) => {
    const style = getComputedStyle(h.el), size = parseFloat(style.fontSize), rows = new Map();
    h.full = parseFloat(style.fontStretch) || 100;
    h.el.replaceChildren(...h.text.split(' ').flatMap((w, i) => [i ? ' ' : '', span('', w)]));
    [...h.el.children].forEach((s) => rows.set(s.offsetTop, [...(rows.get(s.offsetTop) || []), s.textContent]));
    h.lines = [...rows.values()].map((words) => span('', words.join(' ')));
    const boxes = h.lines.map((l) => span('line', l));
    h.el.replaceChildren(...boxes.flatMap((l, i) => [i ? ' ' : '', l]));
    // Each line keeps the room it needs when fully open, so nothing around it moves and the page isn't laid out again.
    boxes.map((l) => [l, l.getBoundingClientRect()]).forEach(([l, { width, height }]) => {
      l.style.cssText = `width: ${(width / size + 0.02).toFixed(3)}em; height: ${(height / size).toFixed(4)}em; contain: layout size;`;
    });
    h.shown = '';
  });
  headings.forEach((h) => track(h.el, 0.98, 0.42, (p) => {
    const width = `${Math.round(mix(72, h.full, 1 - (1 - p) ** 1.5) * 2) / 2}%`;
    if (width !== h.shown) { h.shown = width; h.lines.forEach((l) => { l.style.fontStretch = width; }); }
  }));

  // ---------- Key sentences are read in, word by word ----------
  $$('.lead').forEach((el) => {
    const words = el.textContent.trim().split(/\s+/).map((w) => Object.assign(document.createElement('span'), { textContent: w }));
    el.replaceChildren(...words.flatMap((w, i) => [i ? ' ' : '', w]));
    let read = 0;
    track(el, 0.94, 0.6, (p) => {
      if (p <= read && read) return;
      read = p; // what has been read stays read
      words.forEach((w, i) => { w.style.opacity = clamp(p * (words.length + 3) - i, 0.2, 1).toFixed(2); });
    });
  });

  // ---------- Sheets, screens and pictures ----------
  const feed = (el, name) => (p) => el.style.setProperty(name, p.toFixed(4));
  $$('.sheet').forEach((el) => track(el, 1, 0.3, feed(el, '--in')));
  const screens = $('.screens'), desk = $('#desk'), laptop = $('.laptop');
  if (screens) track(screens, 1, (s) => (wide() && place.dock ? Math.min(land, s.y) - vh * 0.06 : s.y - vh * 0.42), feed(screens, '--open'));
  if (desk && laptop) {
    // The lid turns on its hinge while the base sinks just enough to keep the lid's upper edge below the heading.
    const lift = (p) => {
      const h = laptop.offsetHeight, size = h * (0.84 + 0.16 * p), turn = (1 - p) * 1.5, depth = vw * 3.4;
      return Math.max(0, h - (size * Math.cos(turn) * depth) / (depth - size * Math.sin(turn)));
    };
    const shut = (s) => s.y + laptop.offsetHeight - lift(0) - vh * 0.86; // the closed laptop has come into view
    const top = () => spot(desk.closest('section')).y - 24; // a link to this project stops here: the screen is on by then
    track(desk, shut, (s) => Math.min(top(), shut(s) + vh * 0.42), (p) => {
      desk.style.setProperty('--open', p.toFixed(4));
      desk.style.setProperty('--lift', lift(p).toFixed(1));
    });
  }
  $$('.crop, .godown-more .phone').forEach((el) => track(el, 1, 0.5, feed(el, '--open')));
  if ($('.me')) track($('.me'), 0.95, 0.12, feed($('.me'), '--open'));
  if (finish) track(finish, (s) => s.y + s.h * 0.35 - vh, (s) => s.y + s.h * 1.05 - vh, (p) => $('.floor', finish).style.setProperty('--left', (1 - p).toFixed(4)));

  // ---------- Cards stack up ----------
  const cards = $$('.builds article'), pile = $('.builds');
  cards.slice(1).forEach((next, i) => {
    const card = cards[i];
    const top = (el) => parseFloat(getComputedStyle(el).top) || 0;
    const natural = () => cards.slice(0, i + 1).reduce((y, c) => y + c.offsetHeight, spot(pile).y) + (i + 1) * parseFloat(getComputedStyle(next).marginTop);
    const stuck = () => getComputedStyle(card).position === 'sticky';
    track(pile, () => (stuck() ? natural() - top(card) - card.offsetHeight : 1e9), () => (stuck() ? natural() - top(next) : 1e9 + 1), (p) => card.style.setProperty('--under-next', stuck() ? p.toFixed(4) : 0));
  });

  // ---------- The warehouse fills up, row by row ----------
  const map = $('#map'), svg = $('#map svg');
  let fillFloor = () => false;
  if (svg) {
    const height = svg.viewBox.baseVal.height;
    let falling = [], empty = $$('.cell', svg).map((el) => {
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((name) => +$('rect', el).getAttribute(name));
      el.classList.add('out');
      return { el, bag: $$('rect, path', el), row: y / height, x: x + w / 2, y: y + h, wait: Math.abs(x / 64 - 9) * 24 + Math.random() * 90 }; // from the passage outwards
    });
    track(map, 0.9, (s) => s.y + s.h - vh * 0.9, (p) => {
      const now = performance.now(), next = empty.filter((c) => c.row < p);
      next.forEach((c) => { c.start = now + c.wait; });
      falling.push(...next);
      empty = empty.filter((c) => c.row >= p);
      if (p > 0.8) document.dispatchEvent(new Event('floor-full'));
    });
    fillFloor = (now) => {
      falling = falling.filter(({ el, bag, x, y, start }) => {
        const q = (now - start) / 460;
        if (q < 0) return true;
        el.classList.remove('out');
        el.classList.toggle('bare', q < 0.7); // its number shows once the bag is down
        if (q >= 1) { bag.forEach((b) => b.removeAttribute('transform')); return false; }
        const e = 1 + 2.3 * (q - 1) ** 3 + 1.3 * (q - 1) ** 2; // lands a little too hard, then settles
        const pose = `translate(${x} ${(y - 40 * (1 - e)).toFixed(1)}) scale(${(0.4 + 0.6 * e).toFixed(3)}) translate(${-x} ${-y})`;
        bag.forEach((b) => b.setAttribute('transform', pose));
        return true;
      });
      return falling.length > 0;
    };
  }

  // ---------- Things that happen once, when they come on screen ----------
  const once = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.remove('wait'); once.unobserve(e.target); }
  }), { rootMargin: '0px 0px -10% 0px', threshold: 0.2 });
  $$('.gate, .bars, .points').forEach((el) => { el.classList.add('wait'); once.observe(el); });
  addEventListener('beforeprint', () => $$('.wait').forEach((el) => el.classList.remove('wait')));

  // ---------- Start ----------
  const refresh = () => { measure(); settle(); tracks.forEach((t) => { t.p = -1; }); wake(); };
  breakLines();
  refresh();
  document.fonts?.ready.then(() => { breakLines(); refresh(); });
  addEventListener('load', refresh);
  new ResizeObserver(refresh).observe(document.body);
  addEventListener('resize', () => {
    const turned = innerWidth !== vw;
    if (!turned && Math.abs(innerHeight - vh) < 160 && matchMedia('(pointer: coarse)').matches) return; // a phone's address bar came or went
    vw = innerWidth; vh = innerHeight;
    if (turned) breakLines();
    refresh();
  });
})();
