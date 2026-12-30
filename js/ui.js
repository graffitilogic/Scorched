// Screens (setup, shop, scores), HUD, input and the main loop.
(function () {
  const S = window.Scorch, $ = (id) => document.getElementById(id);
  const screen = $('screen'), hud = $('hud'), rack = $('rack');
  const view = new S.Renderer($('view'));
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const snd = S.audio.play;
  let game = null, demo = null, keyHandler = null, paused = false, fast = false;

  // h('div.cls', {props}, ...children)
  function h(tag, props, ...kids) {
    const [name, ...cls] = tag.split('.'), el = document.createElement(name);
    if (cls.length) el.className = cls.join(' ');
    for (const k in props || {}) {
      const v = props[k];
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style' || k.includes('-') || k === 'role') el.setAttribute(k, v);
      else el[k] = v;
    }
    kids.flat().forEach((c) => c != null && el.append(c));
    return el;
  }
  const btn = (label, fn, cls = '', props) => h('button' + cls, Object.assign({ type: 'button', onclick: fn }, props), label);

  function show(panel, onKey) {
    screen.replaceChildren(panel);
    keyHandler = onKey || null;
    const f = panel.querySelector('[data-focus]');
    if (f) f.focus();
  }
  function hide() { screen.replaceChildren(); keyHandler = null; if (document.activeElement) document.activeElement.blur(); }
  function panel(title, right, body, foot, wide) {
    return h('section.panel' + (wide ? '.wide' : ''), { role: 'dialog', 'aria-label': title }, h('header', null, h('span', null, title), h('span', null, right || '')), h('div.body', null, body), h('footer', null, foot));
  }
  function choice(label, list, get, set) {
    const box = h('div.opts', { role: 'radiogroup', 'aria-label': label });
    const paint = () => box.childNodes.forEach((b, i) => b.setAttribute('aria-checked', list[i][0] === get()));
    list.forEach(([v, t]) => box.append(btn(t, () => { set(v); paint(); snd('tick'); }, '', { role: 'radio' })));
    paint();
    return h('div.row', null, h('span', null, label), box);
  }
  function tankPic(type, color, scale) {
    const s = S.tankSprite(type, color), c = h('canvas.pix', { width: 22, height: 12, style: `width:${22 * scale}px;height:${12 * scale}px` });
    c.getContext('2d').drawImage(s, 0, 0);
    return c;
  }

  // ---- Setup -------------------------------------------------------------
  const setup = { rounds: 5, count: 4, cash: 10000, wind: 'breezy', walls: 'none', land: 'random', wild: true, chatter: 'normal', roster: [] };
  try { Object.assign(setup, JSON.parse(localStorage.getItem('scorched.setup') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('scorched.setup', JSON.stringify(setup)); } catch (e) {} };

  // Remember which lines have been heard, so a new game doesn't repeat the last one.
  try { Object.assign(S.decks, JSON.parse(localStorage.getItem('scorched.lines') || '{}')); } catch (e) {}
  addEventListener('pagehide', () => { try { localStorage.setItem('scorched.lines', JSON.stringify(S.decks)); } catch (e) {} });

  // Difficulties are dealt like cards, so all six appear before any repeats.
  let deal = null;
  function shuffleLevels() {
    const deck = () => S.LEVELS.map((l) => [Math.random(), l.id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    deal = [...deck(), ...deck()];
    setup.roster.forEach((r, i) => { if (r) r.level = deal[i]; });
  }

  function seat(i) {
    if (!setup.roster[i]) {
      const used = setup.roster.filter(Boolean).map((r) => r.name);
      setup.roster[i] = i === 0
        ? { type: 'human', name: 'Player 1', tank: 0, level: deal[i] }
        : { type: 'cpu', name: S.pick(S.CPU_NAMES.filter((n) => !used.includes(n))), tank: i % S.TANKS.length, level: deal[i] };
    }
    if (!setup.roster[i].spend) setup.roster[i].spend = 'big';
    return setup.roster[i];
  }

  // Spending carries forward from the previous computer player. A seat keeps its own value if it was
  // set by hand, unless an earlier seat has been changed since this setup began.
  const touched = new Set();
  function carrySpend(i) {
    const p = seat(i), before = setup.roster.slice(0, i).filter((r) => r.type === 'cpu');
    const changed = [...touched].some((k) => k < i && setup.roster[k].type === 'cpu');
    if (before.length && !touched.has(i) && (changed || !p.spendSet)) p.spend = before[before.length - 1].spend;
    return p;
  }

  function title() {
    game = null; hud.hidden = rack.hidden = true; startDemo();
    const nums = (a) => a.map((n) => [n, String(n)]);
    const go = () => { S.audio.unlock(); if (!deal) shuffleLevels(); save(); touched.clear(); player(0); };
    show(panel('Scorched', 'New game', [
      h('h1', null, 'SCORCHED'), h('p.tag', null, 'Lob shells. Move mountains. Blame the wind.'),
      choice('Rounds', nums([1, 3, 5, 10, 15, 20]), () => setup.rounds, (v) => (setup.rounds = v)),
      choice('Players', nums([2, 3, 4, 5, 6, 7, 8, 9, 10]), () => setup.count, (v) => (setup.count = v)),
      choice('Starting cash', [[0, 'Broke'], [10000, '$10,000'], [30000, '$30,000'], [100000, '$100,000'], [1000000, '$1,000,000']], () => setup.cash, (v) => (setup.cash = v)),
      choice('Wind', [['none', 'Calm'], ['breezy', 'Breezy'], ['gusty', 'Gusty']], () => setup.wind, (v) => (setup.wind = v)),
      choice('Side walls', [['none', 'Open'], ['wrap', 'Wrap around'], ['bounce', 'Bounce'], ['random', 'Random']], () => setup.walls, (v) => (setup.walls = v)),
      choice('Land', ['random', 'hills', 'mountains', 'valley', 'plains', 'cliffs'].map((l) => [l, l[0].toUpperCase() + l.slice(1)]), () => setup.land, (v) => (setup.land = v)),
      choice('Random explosions', [[true, 'On'], [false, 'Off']], () => setup.wild, (v) => (setup.wild = v)),
      choice('Tank chatter', S.CHATTER.map((c) => [c.id, c.name]), () => setup.chatter, (v) => (setup.chatter = v)),
    ], [h('span.note', null, 'Player count includes computers.'), btn('Controls', () => help(title)), btn('Choose players', go, '.go', { 'data-focus': '' })]));
  }

  function player(i) {
    const p = carrySpend(i), color = S.COLORS[i];
    const name = h('input', { type: 'text', maxLength: 14, value: p.name, 'aria-label': 'Name', oninput: () => { p.name = name.value; p.named = true; } });
    const level = choice('Difficulty', S.LEVELS.map((l) => [l.id, l.name]), () => p.level, (v) => { p.level = v; about(); });
    const note = h('p.hint');
    const range = h('input', { type: 'range', min: 0, max: S.SPENDING.length - 1, step: 1, 'aria-label': 'Spending', oninput: () => { p.spend = S.SPENDING[+range.value].id; p.spendSet = true; touched.add(i); paintSpend(); snd('tick'); } });
    const stops = S.SPENDING.map((s, k) => h('span', { onclick: () => { range.value = k; range.dispatchEvent(new Event('input')); } }, s.name));
    const spendNote = h('p.hint');
    const spend = h('div', null, h('div.row', null, h('span', null, 'Spending'), h('div.slider', null, range, h('div.stops', { 'aria-hidden': 'true' }, stops))), spendNote);
    const paintSpend = () => {
      const k = S.SPENDING.findIndex((s) => s.id === p.spend);
      range.value = k; range.setAttribute('aria-valuetext', S.SPENDING[k].name);
      stops.forEach((s, j) => s.classList.toggle('on', j === k));
      spendNote.textContent = S.SPENDING[k].desc;
    };
    paintSpend();
    const about = () => { note.textContent = p.type === 'cpu' ? S.LEVELS.find((l) => l.id === p.level).desc : ''; level.hidden = note.hidden = spend.hidden = p.type !== 'cpu'; };
    const kind = choice('Played by', [['human', 'Human'], ['cpu', 'Computer']], () => p.type, (v) => {
      p.type = v;
      if (!p.named) { p.name = v === 'human' ? 'Player ' + (i + 1) : S.pick(S.CPU_NAMES.filter((n) => !setup.roster.some((r) => r && r.name === n))); name.value = p.name; }
      about();
    });
    const tanks = h('div.opts.tanks', { role: 'radiogroup', 'aria-label': 'Tank' });
    S.TANKS.forEach((t, k) => tanks.append(h('button', { type: 'button', role: 'radio', 'aria-checked': p.tank === k, onclick: () => { p.tank = k; tanks.childNodes.forEach((b, j) => b.setAttribute('aria-checked', j === k)); snd('tick'); } }, tankPic(k, color.hex, 2.5), t.name)));
    about();
    const last = i === setup.count - 1;
    const next = () => { if (!p.name.trim()) p.name = color.name; save(); last ? begin() : player(i + 1); };
    const rest = () => { for (let k = i + 1; k < setup.count; k++) carrySpend(k); save(); begin(); };
    show(panel(`Player ${i + 1} of ${setup.count}`, color.name, [
      kind, h('div.row', null, h('span', null, 'Name'), name), h('div.row', null, h('span', null, 'Tank'), tanks), level, note, spend,
    ], [h('span.note', null, h('i.swatch', { style: `background:${color.hex}` }), `${color.name} team`), btn('Back', () => (i ? player(i - 1) : title())), last ? null : btn('Start with the rest as set', rest), btn(last ? 'Start game' : 'Next player', next, '.go', { 'data-focus': '' })]),
    (e) => { if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') { e.preventDefault(); next(); } });
  }

  function begin() {
    demo = null; deal = null; // the next new game gets a fresh shuffle
    const players = setup.roster.slice(0, setup.count).map((r, i) => S.makePlayer({ name: r.name, type: r.type, level: r.level, spend: r.spend, tank: r.tank }, i));
    game = window.game = new S.Game(players, setup);
    game.sound = snd;
    game.onRoundEnd = scores;
    shopping();
  }

  // ---- Shop --------------------------------------------------------------
  function shopping() {
    startDemo(); hud.hidden = rack.hidden = true;
    game.players.forEach((p) => { if (p.type === 'cpu') S.cpuShop(p); });
    const humans = game.players.filter((p) => p.type === 'human');
    const next = (i) => (i < humans.length ? shop(humans[i], () => next(i + 1)) : fight());
    next(0);
  }

  function fight() { demo = null; hide(); fast = false; hud.hidden = rack.hidden = false; game.startRound(); }

  function shop(p, done) {
    const goods = S.WEAPONS.slice(1).concat(S.GEAR), bought = {};
    let sel = 0;
    const list = h('div.goods.well', { role: 'listbox', 'aria-label': 'Goods', tabIndex: 0, 'data-focus': '' });
    const side = h('div.side'), cash = h('span');
    const rows = goods.map((g, i) => h('button.good', { type: 'button', role: 'option', tabIndex: -1, onclick: () => { sel = i; paint(); }, ondblclick: () => trade(1) }));
    const head = (t) => h('div.good.sub', null, h('span', null, t), h('span', null, 'Price'), h('span', null, 'Per'), h('span', null, 'Own'));
    const cut = S.WEAPONS.length - 1;
    list.append(head('Weapons'), ...rows.slice(0, cut), head('Defence and gear'), ...rows.slice(cut));

    function trade(d) {
      const g = goods[sel], own = p.inv[g.id] || 0;
      if (d > 0 ? p.cash < g.price : !(bought[g.id] > 0)) return snd('no');
      p.cash -= d * g.price; p.inv[g.id] = own + d * g.bundle; bought[g.id] = (bought[g.id] || 0) + d;
      if (g.shield && d > 0 && !p.startShield) p.startShield = g.id;
      if (p.startShield && !(p.inv[p.startShield] > 0)) p.startShield = null;
      snd(d > 0 ? 'buy' : 'tick'); paint();
    }
    function paint() {
      const g = goods[sel];
      cash.textContent = `Round ${game.round + 1} of ${setup.rounds}`;
      rows.forEach((r, i) => {
        const q = goods[i];
        r.classList.toggle('poor', q.price > p.cash); r.setAttribute('aria-selected', i === sel);
        r.replaceChildren(...[q.name, money(q.price), 'x' + q.bundle, String(p.inv[q.id] || '')].map((t) => h('span', null, t)));
      });
      const shields = S.GEAR.filter((x) => x.shield && p.inv[x.id] > 0);
      side.replaceChildren(
        h('div', null, h('i.swatch', { style: `background:${p.color}` }), h('b', null, p.name), h('div.cash', null, money(p.cash))),
        h('p.desc', null, h('b', null, g.name), h('br'), g.desc),
        h('div.opts', null, btn(`Buy ${g.bundle}`, () => trade(1), '', { disabled: p.cash < g.price }), btn('Undo', () => trade(-1), '', { disabled: !(bought[g.id] > 0) })),
        h('div', null, h('b', null, 'Raise at round start'), h('div.opts', { role: 'radiogroup', 'aria-label': 'Starting shield' },
          btn('No shield', () => { p.startShield = null; paint(); }, '', { role: 'radio', 'aria-checked': !p.startShield }),
          shields.map((s) => btn(s.name, () => { p.startShield = s.id; paint(); }, '', { role: 'radio', 'aria-checked': p.startShield === s.id })))),
        h('div', null, h('b', null, `Parachutes (${p.inv.parachute || 0})`), h('div.opts', null, btn(p.chuteOn ? 'Armed' : 'Packed away', () => { p.chuteOn = !p.chuteOn; paint(); }, '', { 'aria-pressed': p.chuteOn }))),
      );
    }
    const move = (d) => { sel = S.clamp(sel + d, 0, goods.length - 1); paint(); rows[sel].scrollIntoView({ block: 'nearest' }); snd('tick'); };
    paint();
    show(panel(`${p.name}: load up`, cash, h('div.shop', null, list, side), [
      h('span.note', null, h('kbd', null, '↑↓'), ' pick  ', h('kbd', null, '→'), ' buy  ', h('kbd', null, '←'), ' undo  ', h('kbd', null, 'D'), ' done'),
      btn('Done', done, '.go'),
    ], true), (e) => {
      const act = { ArrowUp: () => move(-1), ArrowDown: () => move(1), PageUp: () => move(-8), PageDown: () => move(8), ArrowRight: () => trade(1), ArrowLeft: () => trade(-1), d: done, D: done }[e.key];
      if (act) { e.preventDefault(); act(); }
      else if (e.key === 'Enter' && e.target === list) { e.preventDefault(); trade(1); }
    });
  }

  // ---- Scores ------------------------------------------------------------
  function scores(winner) {
    const final = game.round >= setup.rounds;
    const list = game.players.slice().sort((a, b) => b.score - a.score || b.wins - a.wins);
    const table = h('div.well', null, h('table', null,
      h('tr', null, ['Player', 'Score', 'Wins', 'Kills', 'Earned', 'Cash'].map((t) => h('th', null, t))),
      list.map((p) => h('tr', null, h('td', { style: `color:${p.color}` }, p.name), [Math.round(p.score), p.wins, p.kills, money(p.earned), money(p.cash)].map((v) => h('td', null, String(v)))))));
    const line = final ? `${list[0].name} wins the war.` : winner ? `${winner.name} is the last tank standing.` : 'Nobody survived that.';
    const more = () => (final ? title() : shopping());
    setTimeout(() => {
      if (!game || game.state !== 'over') return;
      show(panel(final ? 'Final scores' : `Round ${game.round} of ${setup.rounds}`, '', [h('p', { style: 'margin:0 0 12px;font-weight:bold' }, line), table],
        [final ? btn('Rematch', begin) : null, btn(final ? 'New game' : 'Go to the shop', more, '.go', { 'data-focus': '' })]));
    }, 900);
  }

  function help(back) {
    const k = (a, b) => [h('dt', null, h('kbd', null, a)), h('dd', null, b)];
    show(panel('Controls', '', h('dl.keys', null,
      k('← →', 'Turn the barrel'), k('↑ ↓', 'Power up or down. Hold Shift for single steps'), k('PgUp PgDn', 'Power in steps of 50'),
      k('Tab', 'Next weapon. Shift+Tab goes back'), k('Enter or Space', 'Fire'), k('A D', 'Drive left or right (needs fuel)'),
      k('S', 'Raise your best shield, or replace a worn one'), k('B', 'Use a battery'), k('P', 'Arm or pack parachutes'),
      k('F', 'Fast forward on or off'), k('M', 'Sound on or off'), k('Esc', 'Pause')),
    btn('Back', back, '.go', { 'data-focus': '' })), (e) => { if (e.key === 'Escape') back(); });
  }

  function pause() {
    paused = true;
    const back = () => { paused = false; hide(); };
    show(panel('Paused', '', h('p', { style: 'margin:0' }, `Round ${game.round} of ${setup.rounds}`), [btn('Quit to title', () => { paused = false; title(); }), btn('Controls', () => help(pause)), btn('Resume', back, '.go', { 'data-focus': '' })]),
      (e) => { if (e.key === 'Escape') back(); });
  }

  // ---- Playing -----------------------------------------------------------
  const human = () => game && !paused && game.state === 'aim' && game.current.p.type === 'human' && !screen.firstChild ? game.current : null;
  const aim = (t, d) => { t.angle = S.clamp(Math.round(t.angle) + d, 0, 180); };
  const power = (t, d) => { t.power = S.clamp(Math.round(t.power) + d, 0, game.maxPower(t)); };
  const actions = {
    Tab: (t, e) => { game.cycleWeapon(t, e.shiftKey ? -1 : 1); snd('tick'); },
    Enter: (t, e) => { if (!e.repeat) game.fire(); }, ' ': (t, e) => { if (!e.repeat) game.fire(); },
    PageUp: (t) => power(t, 50), PageDown: (t) => power(t, -50),
    s: (t) => { const id = ['heavy', 'force', 'shield', 'mag'].find((x) => game.canRaise(t, x)); if (id) game.raiseShield(t, id); else snd('no'); },
    b: (t) => { if (!game.useBattery(t)) snd('no'); },
    p: (t) => { t.p.chuteOn = !t.p.chuteOn; snd('tick'); },
    a: (t) => { game.drive(t, -1) || snd('no'); }, d: (t) => { game.drive(t, 1) || snd('no'); },
  };
  const held = {}; // key -> seconds held
  const HOLD = { ArrowLeft: [aim, 1, 45], ArrowRight: [aim, -1, 45], ArrowUp: [power, 1, 260], ArrowDown: [power, -1, 260] };
  const nudge = (k, shift) => { const t = human(); if (t) { const [fn, d] = HOLD[k]; fn(t, d * (fn === power && !shift ? 5 : 1)); snd('tick'); } };

  addEventListener('keydown', (e) => {
    S.audio.unlock();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (keyHandler) keyHandler(e);
    if (e.defaultPrevented || screen.firstChild || !game) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'm') return S.audio.toggle();
    if (k === 'f') { fast = !fast; return; }
    if (k === 'Escape') { e.preventDefault(); return pause(); }
    if (HOLD[k]) { e.preventDefault(); if (!e.repeat) { held[k] = 0; nudge(k, e.shiftKey); } held.shift = e.shiftKey; return; }
    if (actions[k]) { e.preventDefault(); const t = human(); if (t) actions[k](t, e); }
  });
  addEventListener('keyup', (e) => { delete held[e.key]; if (e.key === 'Shift') held.shift = false; });
  addEventListener('blur', () => Object.keys(held).forEach((k) => delete held[k]));
  addEventListener('pointerdown', () => S.audio.unlock());
  addEventListener('pointerup', () => Object.keys(HOLD).forEach((k) => delete held[k]));

  function repeat(dt) {
    const t = human();
    for (const k in HOLD) if (k in held) {
      const before = held[k];
      held[k] += dt;
      if (!t || before < 0.25) continue;
      const [fn, d, rate] = HOLD[k], v = held.shift ? rate * 0.2 : rate * Math.min(1.6, 0.6 + held[k] * 0.5);
      const at = (s) => Math.floor(s * v);
      const n = at(held[k]) - at(before);
      if (n > 0) fn(t, d * n);
    }
  }

  // HUD: built once, then only text and widths change.
  const hold = (label, k, name) => btn(label, null, '', { 'aria-label': name, tabIndex: -1, onpointerdown: (e) => { e.preventDefault(); held[k] = 0; nudge(k, false); }, onpointercancel: () => delete held[k] });
  const f = {}, gearBtns = h('span.adj');
  let gearKey = '';
  ['who', 'angle', 'power', 'fill', 'cap', 'wind', 'gear', 'round', 'fast'].forEach((n) => (f[n] = h({ fill: 'i', cap: 'u', who: 'span.who', gear: 'span', round: 'span', fast: 'span' }[n] || 'b')));
  hud.append(f.who,
    h('span.adj', null, 'Angle', hold('◄', 'ArrowLeft', 'Turn left'), f.angle, hold('►', 'ArrowRight', 'Turn right')),
    h('span.adj', null, 'Power', hold('−', 'ArrowDown', 'Less power'), f.power, hold('+', 'ArrowUp', 'More power'), h('span.meter', null, f.fill, f.cap)),
    h('span', null, 'Wind ', f.wind), h('span.push', null, f.fast, ' ', f.round),
    btn('Menu', (e) => { e.target.blur(); if (!screen.firstChild) pause(); }, '', { tabIndex: -1 }), h('div.gear', null, f.gear, gearBtns));
  const chips = h('div.list'), fire = btn('Fire', () => { if (human()) game.fire(); }, '.go', { tabIndex: -1 });
  rack.append(chips, fire);
  let rackKey = '';
  const text = (el, s) => { if (el.textContent !== s) el.textContent = s; };

  // One button per piece of gear you own. Usable on your turn without ending it.
  function paintGear(t, me) {
    const inv = t.p.inv, items = [];
    if (me) for (const s of S.GEAR) if (s.shield && inv[s.id] > 0)
      items.push([`${t.shield ? 'Swap to' : 'Raise'} ${s.name} (${inv[s.id]})`, () => game.raiseShield(t, s.id), game.canRaise(t, s.id), s.desc]);
    if (me && inv.battery > 0) items.push([`Battery (${inv.battery})`, () => game.useBattery(t), t.hp < 100, S.ITEM.battery.desc]);
    if (me && inv.parachute > 0) items.push([`Chutes (${inv.parachute}) ${t.p.chuteOn ? 'armed' : 'packed'}`, () => { t.p.chuteOn = !t.p.chuteOn; snd('tick'); }, true, S.ITEM.parachute.desc]);
    const key = t.p.index + items.map((i) => i[0] + i[2]).join();
    if (key === gearKey) return;
    gearKey = key;
    gearBtns.replaceChildren(...items.map(([label, use, on, desc]) => btn(label, () => { if (human() === t) use(); }, '', { disabled: !on, title: desc, tabIndex: -1, onmousedown: (e) => e.preventDefault() })));
  }

  function paintHud() {
    const t = game.current;
    if (!t) return;
    const inv = t.p.inv, me = human();
    text(f.who, t.p.name); f.who.style.color = t.p.color;
    const a = Math.round(t.angle);
    text(f.angle, `${String(a <= 90 ? a : 180 - a).padStart(3, '\u00a0')}° ${a === 90 ? 'up' : a < 90 ? 'R\u00a0' : 'L\u00a0'}`);
    text(f.power, String(Math.round(t.power)).padStart(4, '\u00a0'));
    f.fill.style.width = t.power / 10 + '%'; f.cap.style.width = 100 - game.maxPower(t) / 10 + '%';
    text(f.wind, game.wind ? (game.wind < 0 ? '◄'.repeat(Math.ceil(-game.wind / 4)) + ' ' + -game.wind : game.wind + ' ' + '►'.repeat(Math.ceil(game.wind / 4))) : 'calm');
    const g = [`Health ${Math.ceil(t.hp)}`];
    if (t.shield) g.push(`${S.ITEM[t.shield.id].name} ${Math.ceil(t.shield.hp)}`);
    if (inv.fuel) g.push(`Fuel ${inv.fuel}`);
    text(f.gear, g.join('  ·  '));
    paintGear(t, me);
    text(f.round, `Round ${game.round}/${setup.rounds}${S.audio.muted ? '  ·  Muted' : ''}`);
    text(f.fast, fast ? '►► Fast' : '');
    fire.disabled = !me;
    const own = me ? game.owned(t) : [S.ITEM[t.weapon]];
    const key = own.map((w) => w.id + game.ammo(t, w.id)).join() + t.weapon + !!me;
    if (key === rackKey) return;
    rackKey = key;
    chips.replaceChildren(...own.map((w) => btn(w.name + (w.id === 'babymissile' ? '' : ' ' + (me ? game.ammo(t, w.id) : '')), () => { const c = human(); if (c) { c.weapon = w.id; snd('tick'); } }, '', { 'aria-pressed': t.weapon === w.id, tabIndex: -1, disabled: !me, title: w.desc })));
    const on = chips.querySelector('[aria-pressed=true]');
    if (on) on.scrollIntoView({ block: 'nearest' });
  }

  // Quiet computer battle behind the menus.
  function startDemo() {
    if (demo) return;
    demo = new S.Game(Array.from({ length: 5 }, (_, i) => S.makePlayer({ name: S.CPU_NAMES[i], type: 'cpu', level: S.pick(S.LEVELS).id, tank: (i * 3) % 8 }, i)), { cash: 60000, land: 'random', chatter: 'quiet' });
    const go = () => { demo.players.forEach((p) => { p.cash = 60000; S.cpuShop(p); }); demo.startRound(); };
    const mine = demo;
    demo.onRoundEnd = () => setTimeout(() => { if (demo === mine) go(); }, 2500);
    go();
  }

  let then = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - then) / 1000);
    then = now;
    if (demo) { demo.update(dt); view.draw(demo); }
    else if (game && game.theme) {
      repeat(dt);
      if (!paused) {
        const speed = (game.humansAlive ? 1 : 3) * (fast ? 4 : 1);
        for (let i = 0; i < speed; i++) game.update(dt);
      }
      view.draw(game); paintHud();
    }
    requestAnimationFrame(frame);
  }
  title();
  requestAnimationFrame(frame);
})();
