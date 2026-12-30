// Small behaviours for the page. Everything readable is already in index.html, so the page still works without this file.
(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Talking to Zyra (scripted) ----------
  const LINES = {
    photoshop: {
      you: 'Open Photoshop', wait: 'Opening the app', checked: 'The app is open', pose: 'success',
      zyra: 'I’ve opened Photoshop.',
    },
    remind: {
      you: 'Remind me in 10 minutes', wait: 'Saving the reminder', checked: 'The reminder is saved', pose: 'success',
      zyra: 'Okay, I’ll remind you in 10 minutes.',
    },
    screen: {
      you: 'Explain this screen', wait: 'Looking for a shared screen', checked: 'No screen is shared', no: true, pose: 'serious',
      zyra: 'I can’t see it yet.', more: 'Share your screen and I’ll explain it.',
    },
    joke: {
      you: 'Tell me a joke', pose: 'funny',
      zyra: 'Why do programmers use dark mode?', more: 'Because light attracts bugs.', beat: 1500,
    },
  };
  const bubble = $('#bubble');
  if (bubble) {
    const you = $('.you', bubble), step = $('.step', bubble), said = $('.said', bubble);
    const pose = (state, reaction) => window.zyra?.pose(state, reaction);
    const line = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    let timers = [];
    const later = (ms, run) => timers.push(setTimeout(run, calm ? Math.min(ms, 400) : ms));
    const talk = (button) => {
      const l = LINES[button.dataset.line];
      timers.forEach(clearTimeout); timers = [];
      $$('[data-line]').forEach((b) => b.classList.toggle('on', b === button));
      you.replaceChildren(line('span', 'You'), ' ', line('b', l.you));
      you.hidden = false; said.hidden = true; step.hidden = true;
      pose('listening', 'calm');
      const hiddenPart = bubble.getBoundingClientRect().bottom - 180; // the answer grows upwards: keep all of it on screen
      if (hiddenPart < 0) scrollBy({ top: hiddenPart, behavior: calm ? 'instant' : 'smooth' });
      let t = 650;
      if (l.wait) {
        later(t, () => { step.textContent = l.wait; step.className = 'step busy'; step.hidden = false; pose('thinking', 'thinking'); });
        t += 1100;
        later(t, () => { step.textContent = l.checked; step.className = 'step ' + (l.no ? 'no' : 'yes'); pose('idle', l.pose); });
        t += 700;
      }
      later(t, () => { said.replaceChildren(line('b', l.zyra)); said.hidden = false; pose('speaking', l.beat ? 'calm' : l.pose); });
      if (l.more) later(t += l.beat || 500, () => { said.append(' ', line('span', l.more)); pose('speaking', l.pose); });
      later(t + 2300, () => pose('idle', l.pose));
      later(t + 5000, () => { pose('idle', 'calm'); button.classList.remove('on'); });
    };
    $$('[data-line]').forEach((b) => b.addEventListener('click', () => talk(b)));
  }

  // ---------- Agency OS: light and dark screens ----------
  $$('[data-theme-pick]').forEach((button) => button.addEventListener('click', () => {
    $('#desk').classList.toggle('show-dark', button.dataset.themePick === 'dark');
    $$('[data-theme-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
  }));

  // ---------- Rice Godown: the live floor map ----------
  const map = $('#map'), FLOOR = window.FLOOR;
  if (map && FLOOR) {
    const CW = 64, RH = 60, TOP = 34, W = 16 * CW - 6, H = TOP + 22 * RH - 6;
    const x = (col) => (col - 1) * CW, y = (row) => TOP + (row - 1) * RH;
    const box = ([code, col, row, kind]) => {
      if (kind === 2) { // the 1 kg rack: 4 shelves, 8 places each, front and back
        const shelf = +code[1], back = code[2] === 'B', w = (5 * CW - 6) / 8;
        return [(col - 1) * w + (back ? w / 2 : 0) + 1, y(15 + shelf), w / 2 - 2, RH - 6];
      }
      const low = /^D1-(2[0-2])$/.exec(code); // three short places beside the office
      if (low) return [x(5), y(20) + (low[1] - 20) * ((2 * RH) / 3), CW - 6, (2 * RH) / 3 - 6];
      return [x(col), y(row), CW - 6, RH - 6];
    };
    const family = (lot) => FLOOR.rice[lot] || lot;
    const text = (cls, tx, ty, value) => `<text class="${cls}" x="${tx.toFixed(1)}" y="${ty.toFixed(1)}">${value}</text>`;
    const cell = (c, i) => {
      const [code, , , kind, stock] = c, [bx, by, w, h] = box(c), mid = bx + w / 2;
      const lots = stock.map((s) => s[0]);
      let out = `<g class="cell ${stock.length ? 'f-' + family(lots[0]) : 'none'}${kind === 2 ? ' rack' : ''}" data-i="${i}"><rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${kind === 2 ? 4 : 9}"/>`;
      if (lots[1]) out += `<path class="f-${family(lots[1])}" d="M${bx} ${by + h * 0.62}h${w}v${h * 0.38 - 9}a9 9 0 0 1-9 9h-${w - 18}a9 9 0 0 1-9-9z"/>`;
      if (kind !== 2) {
        const short = h < 40;
        if (!short) out += text('code', bx + 7, by + 16, code);
        if (lots.length === 1) out += text('lot', mid, by + (short ? h / 2 + 8 : h / 2 + 15), lots[0]);
        if (lots[1]) out += text('lot two', mid, by + 31, lots[0]) + text('lot two', mid, by + 49, lots[1]);
      }
      return out + text('rank', mid, by + h / 2 + 10, '') + '</g>';
    };
    const heads = ['H1', 'G1', 'F1', 'E1', 'D1', 'C1', 'B1', 'A1', 'O', 'K', 'A', 'B', 'C', 'D', 'E', 'F']
      .map((h, i) => text('head', x(i + 1) + (CW - 6) / 2, 20, h)).join('');
    const marks = `<rect class="mark" x="${x(9)}" y="${y(3)}" width="${2 * CW - 6}" height="${20 * RH - 6}" rx="12"/><text class="mark-name" transform="translate(${x(9) + CW + 4} ${y(12) + 30}) rotate(90)">Passage</text>`
      + `<rect class="mark" x="0" y="${y(20)}" width="${4 * CW - 6}" height="${3 * RH - 6}" rx="12"/><rect class="mark" x="${x(5)}" y="${y(22)}" width="${CW - 6}" height="${RH - 6}" rx="9"/>`
      + text('mark-name', 2 * CW, y(21) + 34, 'Office')
      + `<rect class="mark" x="${x(8)}" y="${y(22)}" width="${CW - 6}" height="${RH - 6}" rx="9"/>` + text('mark-name small', x(8) + (CW - 6) / 2, y(22) + 32, 'Machine');
    map.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Floor map of the warehouse, 341 places. The buttons beside it light up a lot.">${heads}${marks}${FLOOR.cells.map(cell).join('')}<g class="flag"><rect width="104" height="30" rx="8"/><text x="52" y="21">Give first</text></g></svg>`;
    const svg = $('svg', map), cells = $$('.cell', svg), flag = $('.flag', svg), found = $('#found');

    const show = (lot) => {
      const hits = [];
      FLOOR.cells.forEach((c, i) => c[4].forEach((s) => { if (s[0] === lot) hits.push({ i, code: c[0], bags: s[1], days: s[2] }); }));
      hits.sort((a, b) => b.days - a.days || a.i - b.i);
      svg.classList.toggle('search', !!lot);
      cells.forEach((el) => { el.classList.remove('hit', 'first'); el.style.removeProperty('--n'); $('.rank', el).textContent = ''; });
      hits.forEach((h, n) => {
        const el = cells[h.i]; el.classList.add('hit'); el.classList.toggle('first', n === 0);
        el.style.setProperty('--n', n); $('.rank', el).textContent = n + 1;
      });
      if (hits.length) {
        const [bx, by, w] = box(FLOOR.cells[hits[0].i]);
        flag.setAttribute('transform', `translate(${Math.min(W - 104, Math.max(0, bx + w / 2 - 52))} ${by - 36})`);
        svg.append(cells[hits[0].i], flag); // on top of its neighbours
      }
      const bags = hits.reduce((sum, h) => sum + h.bags, 0);
      found.innerHTML = lot
        ? `<p><b>${hits.length} places, ${bags} bags.</b> Give the first one first.</p><ol>${hits.slice(0, 3).map((h) => `<li><b>${h.code}</b> <span>${h.bags} bags, ${h.days} days old</span></li>`).join('')}</ol>`
        : '<p><b>Every colour is a kind of rice.</b> Boiled, steam, raw, idly, basmati, jeeraga samba and hand-pounded.</p>';
      $$('[data-lot]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lot === lot)));
    };
    $$('[data-lot]').forEach((b) => b.addEventListener('click', () => show(b.dataset.lot)));
    // Start with every rice in colour, then find lot 87 once the map is on screen (large screens only).
    if (calm || innerWidth <= 860 || !('IntersectionObserver' in window)) show('87');
    else {
      show('');
      let touched = false;
      $$('[data-lot]').forEach((b) => b.addEventListener('click', () => { touched = true; }, { once: true }));
      const seen = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        seen.disconnect();
        setTimeout(() => touched || show('87'), 1300);
      }, { threshold: 0.3 });
      seen.observe(map);
    }
  }

  // ---------- Two drawings that run once, when they come on screen ----------
  if (!calm && 'IntersectionObserver' in window) {
    const once = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.remove('wait'); once.unobserve(e.target); }
    }), { threshold: 0.45 });
    $$('.gate, .bars').forEach((el) => { el.classList.add('wait'); once.observe(el); });
  }

  // ---------- Copy the email address ----------
  const copy = $('#copy');
  copy?.addEventListener('click', async () => {
    const address = copy.dataset.copy;
    let ok = false;
    try { await navigator.clipboard.writeText(address); ok = true; } catch {
      const box = Object.assign(document.createElement('textarea'), { value: address });
      document.body.append(box); box.select();
      try { ok = document.execCommand('copy'); } catch { /* the address is on the page to copy by hand */ }
      box.remove();
    }
    copy.textContent = ok ? 'Copied' : 'Select the address above';
    setTimeout(() => { copy.textContent = 'Copy address'; }, 2200);
  });
})();
