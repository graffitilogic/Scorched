// Headless checks. All: node test/sim.js   One part: node test/sim.js weapons|aim|rounds|shop
// Parts are independent, so they can run at the same time.
const assert = require('assert');
['data', 'terrain', 'engine', 'ai'].forEach((f) => require('../js/' + f + '.js'));
const S = globalThis.Scorch;
const levels = S.LEVELS.map((l) => l.id);
const cpu = (n, lv) => Array.from({ length: n }, (_, i) => S.makePlayer({ name: 'P' + i, type: 'cpu', level: lv || levels[i % 6], tank: i % 8 }, i));
const run = (g, limit) => { let s = 0; while (g.state !== 'over' && s < limit) { g.step(1 / 120); s += 1 / 120; } return s; };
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
