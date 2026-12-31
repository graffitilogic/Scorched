// Headless checks. All: node test/sim.js   One part: node test/sim.js weapons|aim|rounds|shop|moods|gear|deaths|risk|lines|duels
// Parts are independent, so they can run at the same time.
const assert = require('assert');
['data', 'lines', 'terrain', 'engine', 'ai'].forEach((f) => require('../js/' + f + '.js'));
const S = globalThis.Scorch;
const levels = S.LEVELS.map((l) => l.id);
const cpu = (n, lv) => Array.from({ length: n }, (_, i) => S.makePlayer({ name: 'P' + i, type: 'cpu', level: lv || levels[i % 6], tank: i % 8 }, i));
const run = (g, limit) => { let s = 0; while (g.state !== 'over' && s < limit) { g.step(1 / 120); s += 1 / 120; } return s; };
// Level ground at y 400, with every tank standing on it.
const flat = (g) => {
  g.terrain.solid.fill(0);
  for (let y = 400; y < S.H; y++) for (let x = 0; x < S.W; x++) g.terrain.put(x, y, 0);
  g.tanks.forEach((t) => { t.y = 399; });
};
const sane = (g) => g.tanks.forEach((t) => { assert(isFinite(t.x + t.y + t.hp + t.p.cash + t.p.score), 'NaN'); assert(t.y < S.H && t.hp >= 0 && t.hp <= 100); });

const part = process.argv[2];
const want = (n) => !part || part === n;

// Every weapon, with every wall type, resolves and ends the turn.
if (want('weapons')) for (const w of S.WEAPONS) for (const walls of ['none', 'wrap', 'bounce']) for (let k = 0; k < 6; k++) {
  const g = new S.Game(cpu(4).map((p) => { p.type = 'human'; return p; }), { walls, wind: 'gusty' });
  g.startRound();
  const t = g.current;
  t.p.inv[w.id] = 1; t.weapon = w.id; t.angle = S.rand(0, 180); t.power = S.rand(100, 1000);
  if (k > 3) g.tanks.forEach((o) => { const id = ['shield', 'force', 'heavy', 'mag'][o.p.index]; o.p.inv[id] = 1; g.raiseShield(o, id); });
  g.fire();
  let s = 0;
  while (g.state === 'busy' && s < 60) { g.step(1 / 120); s += 1 / 120; }
  assert(g.state !== 'busy', `${w.name}/${walls} never finished`);
  if (w.id !== 'babymissile') assert.strictEqual(t.p.inv[w.id], 0);
  sane(g);
}
if (want('weapons')) console.log('all weapons resolve');

// Bigger spenders spend more, and nobody overspends.
if (want('shop')) for (const cash of [0, 10000, 100000, 1000000]) {
  const avg = S.SPENDING.map((st) => {
    let spent = 0;
    for (let i = 0; i < 120; i++) {
      const p = cpu(6)[i % 6]; p.cash = cash; p.spend = st.id;
      S.cpuShop(p);
      assert(p.cash >= 0 && cash - p.cash <= cash * st.share + 0.01, st.id + ' overspent');
      spent += cash - p.cash;
    }
    return Math.round(spent / 120);
  });
  for (let i = 1; i < 4; i++) assert(cash === 0 || avg[i] > avg[i - 1], 'spending out of order at ' + cash + ': ' + avg);
  console.log('cash', cash, 'average spent', S.SPENDING.map((st, i) => st.id + ' ' + avg[i]).join(', '));
}

// A shield can be raised mid-round, and only replaced by something better.
if (want('gear')) {
  const g = new S.Game(cpu(2)); g.startRound();
  const t = g.current; t.p.inv = { shield: 3, heavy: 1 }; t.shield = null;
  assert(g.raiseShield(t, 'shield') && t.p.inv.shield === 2, 'raise');
  assert(!g.raiseShield(t, 'shield') && t.p.inv.shield === 2, 'full shield must not be wasted');
  t.shield.hp = 20;
  assert(g.raiseShield(t, 'shield') && t.shield.hp === 90 && t.p.inv.shield === 1, 'replace worn');
  assert(g.raiseShield(t, 'heavy') && t.shield.hp === 220, 'upgrade');
  assert(!g.raiseShield(t, 'shield') && t.p.inv.shield === 1, 'no downgrade');
  assert.strictEqual(g.current, t); assert.strictEqual(g.state, 'aim');
  console.log('shields raise, replace and upgrade');
}

// Every kind of tank death finishes, and hurts exactly who it should.
if (want('deaths')) {
  for (const d of S.DEATHS) for (const gap of [30, 80]) {
    let near = 0, shooter = 0;
    for (let i = 0; i < 20; i++) {
      const g = new S.Game(cpu(3), { land: 'plains', wind: 'none' }); g.startRound();
      const by = g.current, [dead, pal] = g.tanks.filter((t) => t !== by);
      dead.x = 480; by.x = 480 - gap; pal.x = 480 + gap;
      flat(g);
      const before = g.terrain.solid.reduce((a, b) => a + b, 0);
      g.hurt(dead, 100, by); g.state = 'busy'; g.quiet = 0; g.die(dead, d);
      let s = 0; while (g.state === 'busy' && s < 40) { g.step(1 / 120); s += 1 / 120; if (g.state === 'aim') break; }
      assert(g.state !== 'busy', d.id + ' never finished'); assert(!dead.alive); sane(g);
      if (pal.hp < 100) near++; if (by.hp < 100) shooter++;
      if (!d.pops) assert.strictEqual(g.terrain.solid.reduce((a, b) => a + b, 0), before);
    }
    console.log(d.id.padEnd(9), 'gap', gap, 'neighbour hurt', near + '/20, shooter hurt', shooter + '/20');
    if (!d.pops) assert(near + shooter === 0);
    else if (gap === 30 || d.id === 'meltdown') assert(near === 20 && shooter === 20);
  }
  const g = new S.Game(cpu(2)), c = {};
  for (let i = 0; i < 10000; i++) { const id = g.pickDeath().id; c[id] = (c[id] || 0) + 1; }
  S.DEATHS.forEach((d) => assert(Math.abs(c[d.id] / 100 - d.weight) < 2.5, JSON.stringify(c)));
}

// Lines fit on screen, never repeat until the deck runs out, suit the speaker, and follow the chatter setting.
if (want('lines')) {
  const sets = [['', S.SAY]].concat(Object.keys(S.VOICES).map((v) => [v, S.VOICES[v].lines]));
  let total = 0;
  for (const [voice, lines] of sets) {
    let n = 0;
    for (const kind in lines) {
      const all = lines[kind]; n += all.length;
      assert(S.SAY[kind], 'unknown kind ' + kind);
      assert.strictEqual(new Set(all).size, all.length, voice + ' ' + kind + ' has a duplicate');
      all.forEach((l) => assert(l.replace(/\{name\}/g, 'M'.repeat(14)).length <= 76, 'too long: ' + l));
      if (['oops', 'selfkill', 'miss'].includes(kind)) assert(!all.some((l) => l.includes('{name}')), 'nobody to name in ' + kind);
    }
    total += n;
    console.log((voice || 'shared').padEnd(8), n, 'lines');
  }
  assert.strictEqual(levels.filter((l) => S.VOICES[l]).length, 6);
  for (const kind in S.SAY) {
    S.decks = {};
    assert.strictEqual(new Set(S.SAY[kind].map(() => S.deal(kind, true, null))).size, S.SAY[kind].length, kind + ' repeated early');
    for (const v of levels) for (let i = 0; i < 60; i++) {
      const l = S.deal(kind, true, v), own = S.VOICES[v].lines;
      assert(l && (S.SAY[kind].includes(l) || Object.values(own).some((x) => x.includes(l))));
      if (v === 'cyborg') assert(!S.SAY[kind].includes(l) && l.length < 45, 'cyborg said: ' + l);
      if (kind !== 'dare' && kind !== 'grudge') assert(!S.deal(kind, false, v).includes('{name}'));
    }
  }
  console.log(total, 'lines in all; nobody repeats early, cyborgs stay in character');
  let last = -1;
  for (const c of S.CHATTER) {
    let said = 0, turns = 0;
    for (let i = 0; i < 6; i++) {
      const g = new S.Game(cpu(6), { cash: 30000, chatter: c.id }), say = g.say.bind(g);
      g.say = (...a) => { said++; say(...a); };
      g.players.forEach(S.cpuShop); g.startRound(); run(g, 400); turns += g.turns;
    }
    console.log(c.name.padEnd(8), (said / turns).toFixed(2), 'lines per turn');
    assert(said / turns > last); if (!c.rate) assert.strictEqual(said, 0);
    last = said / turns;
  }
}

// Reactions fire for the right reasons, and grudges steer aim.
if (want('moods')) {
  const setup = (lv) => { const g = new S.Game(cpu(4, lv), { wind: 'none', land: 'plains' }); g.startRound(); return g; };
  const heard = (n, stage, who, lv) => { const c = {}; for (let i = 0; i < n; i++) { const g = setup(lv); const [a, b] = [g.current, g.tanks.find((t) => t !== g.current)]; g.tanks.forEach((t) => (t.say = null)); stage(g, a, b); g.react(); const s = who === 'a' ? a.say : b.say; if (s) { assert(!/[{}]/.test(s.text)); c[s.kind] = (c[s.kind] || 0) + 1; } } return c; };
  const only = (c, k) => assert.deepStrictEqual(Object.keys(c), [k], JSON.stringify(c));
  only(heard(80, (g, a, b) => g.hurt(b, 30, a), 'b'), 'ouch');
  only(heard(80, (g, a) => g.hurt(a, 30, a), 'a'), 'oops');
  only(heard(80, (g, a, b) => { b.p.inv.heavy = 1; g.raiseShield(b, 'heavy'); g.hurt(b, 30, a); }, 'b'), 'shielded');
  only(heard(80, (g, a, b) => { g.hurt(b, 200, a); g.die(b); }, 'a'), 'gloat');
  only(heard(80, (g, a, b) => { g.hurt(a, 40, b); g.shot.self = false; g.hurt(b, 200, a); g.die(b); }, 'a'), 'avenged');
  only(heard(80, (g, a) => { g.hurt(a, 200, a); g.die(a); }, 'a'), 'selfkill');
  for (const lv of levels.slice(1)) {
    let n = 0;
    for (let i = 0; i < 25; i++) {
      const g = setup(lv), t = g.current, foe = S.pick(g.tanks.filter((o) => o !== t));
      t.p.grudges[foe.p.index] = 80;
      while (!t.plan) g.step(1 / 120);
      if (t.plan.target === foe) n++;
    }
    console.log(lv.padEnd(8), 'aims at its rival', n + '/25');
    assert(n >= 18, lv + ' ignores grudges');
  }
  const kinds = {};
  for (let i = 0; i < 3; i++) {
    const g = new S.Game(cpu(6), { cash: 30000 }), say = g.say.bind(g);
    g.say = (t, k, a, s) => { kinds[k] = (kinds[k] || 0) + 1; say(t, k, a, s); assert(!/[{}]/.test(t.say.text)); };
    for (let r = 0; r < 2; r++) { g.players.forEach(S.cpuShop); g.startRound(); run(g, 1800); }
  }
  console.log('lines heard in 6 rounds', JSON.stringify(kinds));
}

// Computer players weigh the explosion a kill would cause.
if (want('risk')) {
  // A stands at 480 and can kill Near (gap away) or Far. Crowd stands next to whichever tank `crowd` says.
  const stage = (lv, o = {}) => {
    const g = new S.Game(cpu(4, lv), { land: 'plains', wind: 'none', chatter: 'chatty', wild: o.wild !== false }); g.startRound();
    const t = g.current, [near, far, crowd] = g.tanks.filter((x) => x !== t);
    t.x = 480; near.x = 480 + (o.gap || 60); far.x = 150; crowd.x = o.crowd ? 150 - 40 : 850;
    g.tanks.forEach((x) => { x.y = g.levelPad(x.x); x.hp = 100; x.say = null; x.p.spend = 'big'; });
    t.p.inv = { missile: 9 }; near.hp = far.hp = 20; crowd.hp = 100; t.target = near;
    if (o.also) o.also(g, t, near, far);
    while (!t.plan) g.step(1 / 120);
    return { g, t, near, far, crowd, at: t.plan.target };
  };
  const count = (lv, o, who, N = 25) => { let n = 0; for (let i = 0; i < N; i++) { const s = stage(lv, o); if (s.at === s[who]) n++; } return n; };
  const say = (what, lv, n) => console.log(what.padEnd(34), lv.padEnd(8), n + '/25');
  for (const lv of ['tosser', 'chooser', 'spoiler', 'cyborg']) {
    const shy = count(lv, {}, 'near'); say('shoots the close tank', lv, shy); assert(shy <= 3);
    const mad = count(lv, { also: (g, t, near) => { t.p.grudges[near.p.index] = 90; } }, 'near'); say('  with a big grudge', lv, mad); assert(mad >= 22);
  }
  for (const lv of ['tosser', 'chooser', 'spoiler']) {
    const off = count(lv, { wild: false }, 'near'); say('  random explosions off', lv, off); assert(off >= 22);
    const yolo = count(lv, { also: (g, t) => { t.p.spend = 'yolo'; } }, 'near'); say('  yolo', lv, yolo); assert(yolo >= 22);
    const hurt = count(lv, { also: (g, t) => { t.hp = 20; } }, 'near'); say('  nearly dead', lv, hurt); assert(hurt >= 18);
  }
  const reckless = count('shooter', {}, 'near'); say('shoots the close tank', 'shooter', reckless); assert(reckless >= 22);
  for (const lv of ['spoiler', 'cyborg']) { const n = count(lv, { gap: 300, crowd: true }, 'far'); say('goes for the one in a crowd', lv, n); assert(n >= 22); }
  const worth = count('cyborg', { also: (g, t, near, far) => { g.tanks.forEach((x) => { if (x !== t && x !== near) { x.hp = 100; x.shield = { id: 'heavy', hp: 220, max: 220 }; } }); } }, 'near');
  say('close, but by far the best target', 'cyborg', worth); assert(worth >= 22);
  const s = stage('cyborg', { also: (g, t, near) => { t.p.grudges[near.p.index] = 90; t.p.inv.heavy = 1; t.shield = { id: 'shield', hp: 5, max: 90 }; } });
  assert(s.t.shield.id === 'heavy' && s.t.say.kind === 'dare', 'shield up and dare');
  console.log('worn shield replaced before a risky kill; said:', s.t.say.text);
  // The estimate should match what really happens.
  for (const gap of [40, 60, 90, 140]) {
    let hurt = 0, lost = 0; const N = 250;
    let guess;
    for (let i = 0; i < N; i++) {
      const g = new S.Game(cpu(3), { land: 'plains', wind: 'none' }); g.startRound();
      const by = g.current, [dead, pal] = g.tanks.filter((x) => x !== by);
      dead.x = 480; by.x = 480 - gap; pal.x = 930; flat(g);
      g.tanks.forEach((x) => { x.p.inv.parachute = 9; });
      guess = S.wreckRisk(g, by, gap);
      dead.hp = 1; g.hurt(dead, 5, by); g.state = 'busy'; g.quiet = 0; g.die(dead);
      let s = 0; while (g.state === 'busy' && s < 40) { g.step(1 / 120); s += 1 / 120; }
      if (by.hp < 100) hurt++;
      lost += 100 - by.hp;
    }
    console.log(`gap ${gap}: expected hurt ${(guess.hurt * 100).toFixed(0)}%, saw ${(hurt / N * 100).toFixed(0)}%; average loss ${(lost / N).toFixed(1)} (harm score ${guess.harm.toFixed(1)})`);
    assert(Math.abs(guess.hurt - hurt / N) < 0.12, 'estimate is off');
  }
}

// With random explosions off, every tank goes out with the same plain pop.
if (want('deaths')) {
  const g = new S.Game(cpu(2), { wild: false });
  for (let i = 0; i < 500; i++) assert.strictEqual(g.pickDeath().id, 'pop');
  console.log('random explosions off: always a plain pop');
}

// Hit rate on the first shot should rise with difficulty.
if (want('aim')) for (const lv of levels) {
  let hits = 0; const N = 40;
  for (let i = 0; i < N; i++) {
    const g = new S.Game(cpu(2, lv), { wind: 'gusty' });
    g.startRound();
    const t = g.current, foe = g.tanks.find((o) => o !== t);
    while (g.state === 'aim') g.step(1 / 120);
    while (g.state === 'busy') g.step(1 / 120);
    if (foe.hp < 100) hits++;
  }
  console.log(lv.padEnd(8), 'first-shot hits', hits + '/' + N);
}

// Two damaged tanks too far apart to reach each other must still settle it.
if (want('duels')) {
  for (const pair of [['spoiler', 'spoiler'], ['tosser', 'moron'], ['shooter', 'cyborg'], ['moron', 'moron']]) {
    const laps = [];
    for (let i = 0; i < 6; i++) {
      const g = new S.Game(cpu(2).map((p, k) => { p.level = pair[k]; return p; }), { wind: 'gusty', land: 'plains' });
      g.startRound();
      g.tanks.forEach((t, k) => { t.x = k ? 860 : 100; t.hp = k ? 15 : 50; });
      flat(g);
      const s = run(g, 900);
      assert.strictEqual(g.state, 'over', pair + ' still at it after ' + Math.round(s));
      laps.push(g.turns / 2);
    }
    console.log(pair.join(' v ').padEnd(18), 'laps to settle', laps.map(Math.round).join(' '));
  }
  const g = new S.Game(cpu(2)); g.startRound(); g.tanks[0].hp = 20;
  assert.strictEqual(g.maxPower(g.tanks[0]), 200); g.turns = 11; assert.strictEqual(g.maxPower(g.tanks[0]), 200);
  g.turns = 16; assert.strictEqual(g.maxPower(g.tanks[0]), 425); g.turns = 200; assert.strictEqual(g.maxPower(g.tanks[0]), 1000);
}

// Full games.
if (want('rounds')) {
  let worst = 0;
  for (let i = 0; i < 4; i++) {
    const g = new S.Game(cpu(2 + ((Math.random() * 9) | 0)), { walls: 'random', wind: 'gusty', cash: S.pick([30000, 1000000]) });
    g.players.forEach((p) => (p.spend = S.pick(S.SPENDING).id));
    for (let r = 0; r < 4; r++) {
      g.players.forEach(S.cpuShop); g.startRound();
      const s = run(g, 1800); worst = Math.max(worst, s);
      if (g.state !== 'over') console.log('STUCK', JSON.stringify({
        state: g.state, turns: g.turns, walls: g.walls, wind: g.wind, fluid: g.fluid.length, booms: g.booms.length, settleT: g.settleT, quiet: g.quiet,
        proj: g.proj.slice(0, 3).map((p) => [p.w.id, p.mode, p.age, p.x, p.y, p.vx, p.vy]),
        alive: g.alive.map((t) => [t.p.level, t.x, t.y, t.hp, t.dying, t.fall, t.weapon, t.angle, t.power]),
      }));
      assert.strictEqual(g.state, 'over', 'round did not finish'); sane(g);
    }
  }
  console.log('16 cpu rounds finished; longest', Math.round(worst), 'game-seconds');
}
