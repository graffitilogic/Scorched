// Computer players: shopping, weapon choice and aiming.
(function (root) {
  const S = root.Scorch, W = S.W, H = S.H;
  const { rand, pick, clamp } = S;
  const gauss = () => (Math.random() + Math.random() + Math.random() + Math.random() - 2) * 1.0;

  // care: how well they judge the blast when a tank dies. 1 avoids killing right beside itself,
  // 2 weighs the full odds and looks for rivals to catch in it.
  const SKILL = {
    shooter: { angle: 4, power: 0.06, wind: 0.5, smart: 0 },
    tosser: { angle: 5, power: 0.12, wind: 1, learn: 0.5, smart: 0, care: 1 },
    chooser: { angle: 1.6, power: 0.035, wind: 1, smart: 1, care: 1 },
    spoiler: { angle: 0.7, power: 0.015, wind: 1, smart: 1, care: 2 },
    cyborg: { angle: 0.15, power: 0.003, wind: 1, smart: 2, care: 2 },
  };

  // Where would this shot land? Exact for constant acceleration, so it matches the engine at any step size.
  S.predict = function (g, t, angle, power, wind, dt = 1 / 60) {
    const m = g.muzzle(t, angle), a = (angle * Math.PI) / 180, v = (power / 1000) * S.VMAX;
    let { x, y } = m, vx = Math.cos(a) * v, vy = -Math.sin(a) * v;
    const probe = { by: t, left: false }, ax = wind * S.WIND, ay = g.gravity;
    if (g.terrain.at(x, y)) return { x, y, blocked: true };
    for (let i = 0; i < 1400; i++) {
      const dx = vx * dt + 0.5 * ax * dt * dt, dy = vy * dt + 0.5 * ay * dt * dt;
      vx += ax * dt; vy += ay * dt;
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 3));
      for (let k = 0; k < n; k++) {
        x += (vx < 0 ? -1 : 1) * Math.abs(dx) / n; y += dy / n;
        if (g.walls === 'wrap') x = (x + W) % W;
        else if (g.walls === 'bounce') { if (x < 0 || x >= W) { x = clamp(x, 0, W - 0.01); vx *= -0.9; } }
        else if (x < -160 || x > W + 160) return { x, y, lost: true };
        if (y >= H - 1) return { x, y: H - 1 };
        if (y < 0) continue;
        const h = g.hitAt(x, y, probe);
        if (h) return { x, y, tank: h.tank };
      }
    }
    return { x, y, lost: true };
  };

  S.solve = function (g, t, target, wind, blast) {
    const max = g.maxPower(t), c = g.center(target), me = g.center(t);
    const score = (a, p, dt) => {
      const e = S.predict(g, t, a, p, wind, dt);
      if (e.lost) return 1e4;
      let d = e.tank === target ? 0 : Math.hypot(e.x - c.x, e.y - c.y);
      const self = Math.hypot(e.x - me.x, e.y - me.y);
      if (self < blast + 14) d += 400 + (blast + 14 - self) * 3;
      return d + (e.blocked ? 300 : 0) + Math.abs(Math.abs(a - 90) - 35) * 0.04; // prefer arcs that stay on screen
    };
    let best = { d: Infinity, a: 90, p: 300 };
    const tryIt = (a, p, dt) => {
      if (p < 20 || p > max || a < 0 || a > 180) return;
      const d = score(a, p, dt);
      if (d < best.d) best = { d, a, p };
    };
    for (let a = 10; a <= 170; a += 5) for (let p = 100; p <= max; p += 30) tryIt(a, p, 1 / 40);
    for (const s of [[2, 12], [1, 5], [0.5, 2]]) {
      const b = best;
      best = Object.assign({}, b, { d: score(b.a, b.p, 1 / 60) });
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) tryIt(b.a + i * s[0], b.p + j * s[1], 1 / 60);
    }
    return best;
  };

  // What a wreck at distance d would do to tank o, averaged over the endings in play.
  // hurt: chance of losing any health. harm: health lost, with dying counted as DEATH more.
  const DEATH = 60, NEAR = 0.15; // NEAR: chance of getting hurt that makes a kill feel too close
  const falloff = (r, dmg, gap) => (gap < r ? dmg * (1 - (gap / r) * 0.85) : 0);

  // One scattered bomblet: its chance of reaching a tank d away on level ground, and its average damage.
  function bomblet(g, d) {
    const { r, dmg, speed: [lo, hi] } = S.BOMBLET, N = 12;
    let hits = 0, sum = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const a = 0.25 + ((i + 0.5) / N) * (Math.PI - 0.5), v = lo + ((j + 0.5) / N) * (hi - lo);
      const n = falloff(r, dmg, Math.abs((v * v * Math.sin(2 * a)) / g.gravity - d));
      sum += n;
      if (n) hits++;
    }
    return { chance: hits / (N * N), dmg: sum / (N * N) };
  }

  S.wreckRisk = function (g, o, d, shield = o.shield ? o.shield.hp : 0) {
    d = Math.max(0, d - (shield ? 17 : 8));
    let all = 0, hurt = 0, harm = 0;
    for (const how of g.deaths) {
      const pops = (how.pops || []).reduce((a, [r, dmg]) => a + falloff(r, dmg, d), 0);
      const b = how.bomblets ? bomblet(g, d) : null;
      const lost = Math.min(o.hp, Math.max(0, pops + (b ? b.dmg * how.bomblets : 0) - shield));
      const chance = pops > shield ? 1 : b && shield < S.BOMBLET.dmg ? 1 - Math.pow(1 - b.chance, how.bomblets) : 0;
      all += how.weight;
      hurt += how.weight * chance;
      harm += how.weight * (lost + (lost >= o.hp ? DEATH : 0));
    }
    return { hurt: hurt / all, harm: harm / all };
  };

  const punch = (w) => (w.kind === 'napalm' ? w.n * w.dmg * 1.3 : w.kind === 'mirv' ? w.dmg * 1.3 : w.dmg * 0.95);
  const toughness = (o) => o.hp + (o.shield ? o.shield.hp : 0);

  // What killing o with w could cost this tank, and what it could do to everyone else.
  S.weigh = function (g, t, o, w) {
    const likely = clamp((punch(w) / toughness(o) - 0.6) / 0.4, 0, 1); // will this shot finish it?
    const gap = (x) => { const a = g.center(x), b = g.center(o); return Math.hypot(a.x - b.x, a.y - b.y); };
    const me = S.wreckRisk(g, t, gap(t));
    let bonus = 0;
    if (likely) for (const x of g.alive) if (x !== t && x !== o) bonus += S.wreckRisk(g, x, gap(x)).harm;
    return { likely, gap: gap(t), danger: me.harm * likely, bonus: bonus * likely, close: likely >= 0.5 && me.hurt >= NEAR };
  };

  const FURY = 60; // a grudge this big is worth getting hurt for
  const shieldUp = (g, t) => ['heavy', 'force', 'shield', 'mag'].find((id) => g.canRaise(t, id));

  function chooseWeapon(g, t, target, smart) {
    const yolo = spending(t.p).id === 'yolo';
    const usable = g.owned(t).filter((w) => ['missile', 'mirv', 'leap', 'funky', 'napalm', 'roller'].includes(w.kind));
    const dist = Math.abs(target.x - t.x);
    const safe = usable.filter((w) => dist > (w.kind === 'mirv' ? w.n * 14 : w.kind === 'funky' ? 110 : 0) + (w.r || 40) + 25);
    if (!safe.length) return S.ITEM.babymissile;
    if (!smart && !yolo) return pick(safe);
    // Smallest weapon likely to finish the job, otherwise the strongest one we have.
    const need = toughness(target);
    const byPunch = safe.slice().sort((a, b) => punch(a) - punch(b));
    return (!yolo && byPunch.find((w) => punch(w) >= need)) || byPunch[byPunch.length - 1];
  }

  function plan(g, t) {
    const foes = g.alive.filter((o) => o !== t);
    let level = t.p.level;
    if (level === 'moron' && Math.random() < Math.min(0.6, g.stale * 0.06)) level = 'shooter'; // even a moron gets lucky eventually
    if (level === 'moron') {
      const w = pick(g.owned(t)), foe = g.nemesis(t); // a wronged moron at least faces the right way
      return { target: foe, angle: !foe ? rand(25, 155) : foe.x > t.x ? rand(25, 85) : rand(95, 155), power: rand(200, Math.min(850, g.maxPower(t))), weapon: w.id };
    }
    const k = SKILL[level];
    if (!t.shield) {
      const s = ['heavy', 'force', 'shield', 'mag'].find((id) => t.p.inv[id] > 0);
      if (s && k.smart) g.raiseShield(t, s);
    }
    while (k.smart && t.hp <= 70 && g.useBattery(t));

    let target = t.target && t.target.alive ? t.target : null;
    const sore = (o) => t.p.grudges[o.p.index] || 0, foe = g.nemesis(t);
    // Cyborgs weigh a grudge against an easy kill. Everyone else just goes for it.
    const ease = (o) => toughness(o) - sore(o) * 0.4;
    if (k.smart === 2) target = foes.slice().sort((a, b) => ease(a) - ease(b))[0];
    else if (foe && (!target || sore(foe) > sore(target) + 15)) target = foe;
    if (!target) target = pick(foes);

    // Think about the explosion before causing it. YOLO spenders, the furious and the nearly dead don't mind.
    const arms = new Map(foes.map((o) => [o, chooseWeapon(g, t, o, k.smart)]));
    const fearless = (o) => spending(t.p).id === 'yolo' || toughness(t) <= 25 || sore(o) >= FURY;
    const odds = new Map(k.care ? foes.map((o) => [o, S.weigh(g, t, o, arms.get(o))]) : []);
    let rest = foes;
    if (k.care === 1) {
      const safe = (o) => !odds.get(o).close || fearless(o);
      rest = foes.filter(safe).concat(foes.filter((o) => !safe(o)));
      if (!safe(target)) target = rest[0];
    } else if (k.care === 2) {
      // Lower is better. A nudge, not a veto: a good enough target still gets shot at close range.
      const cost = (o) => (k.smart === 2 ? ease(o) : -sore(o) * 0.4 - (o === target ? 20 : 0)) + (fearless(o) ? 0 : odds.get(o).danger * 2.5) - odds.get(o).bonus * 1.5;
      rest = foes.slice().sort((a, b) => cost(a) - cost(b));
      if (sore(target) < FURY) target = rest[0];
    }

    const wind = g.wind * Math.min(1, k.wind + g.stale * 0.1); // in a long duel, even a shooter learns the wind
    let w, sol;
    for (const o of [target].concat(rest.filter((f) => f !== target))) {
      const cw = arms.get(o), s = S.solve(g, t, o, wind, cw.r || 40);
      if (!sol || s.d < sol.d) { sol = s; w = cw; target = o; }
      if (s.d < 20 || !k.smart) break;
    }
    if (t.target !== target) { t.target = target; t.shots = 0; }

    // Buried or walled in: clear the dirt first.
    const m = g.muzzle(t, sol.a);
    const buried = () => { const e = S.predict(g, t, sol.a, sol.p, wind), c = g.center(t); return e.blocked || Math.hypot(e.x - c.x, e.y - c.y) < 60; };
    if (g.terrain.at(m.x, m.y) || sol.d > 300) {
      const dig = ['riotblast', 'riotcharge'].find((id) => t.p.inv[id] > 0);
      if (dig && buried()) return { target, angle: target.x > t.x ? 60 : 120, power: t.power, weapon: dig };
      w = S.ITEM.babymissile;
    }
    // Swap a worn shield for a fresh one if the blast could reach us.
    const risk = odds.get(target);
    let dare = false;
    if (risk && w === arms.get(target) && risk.likely && spending(t.p).id !== 'yolo') {
      const id = shieldUp(g, t);
      if (id && risk.danger > 4 && S.wreckRisk(g, t, risk.gap, S.ITEM[id].shield.hp).harm * risk.likely < risk.danger * 0.7) g.raiseShield(t, id);
      dare = risk.close && sore(target) >= FURY;
    }

    const err = k.learn ? Math.pow(k.learn, t.shots || 0) : 1;
    t.shots = (t.shots || 0) + 1;
    return { target, angle: sol.a + gauss() * k.angle * err, power: sol.p * (1 + gauss() * k.power * err), weapon: w.id, dare };
  }

  S.cpuTurn = function (g, t, dt) {
    t.think += dt;
    if (t.think < 0.35) return;
    if (!t.plan) {
      t.plan = plan(g, t);
      t.plan.angle = clamp(Math.round(t.plan.angle), 0, 180);
      t.plan.power = clamp(Math.round(t.plan.power), 20, g.maxPower(t));
      t.weapon = t.plan.weapon;
      const foe = t.plan.target;
      if (!t.say) {
        const w = S.ITEM[t.weapon], special = ['nuke', 'babynuke', 'deathshead'].includes(w.id) ? 'big' : { napalm: 'hot', dirt: 'dirt', liquid: 'dirt' }[w.kind];
        if (foe && t.plan.dare) g.chat(t, 'dare', foe, 0.9, 1.9);
        else if (foe && foe === g.nemesis(t) && Math.random() < 0.6) g.chat(t, 'grudge', foe, 0.6, 1.9);
        else g.chat(t, special && Math.random() < 0.6 ? special : 'fire', foe, 0.35, 1.9);
      }
    }
    const da = t.plan.angle - t.angle, dp = t.plan.power - t.power;
    t.angle += clamp(da, -110 * dt, 110 * dt);
    t.power += clamp(dp, -700 * dt, 700 * dt);
    if (Math.abs(da) < 0.5 && Math.abs(dp) < 3) {
      t.angle = t.plan.angle; t.power = t.plan.power;
      t.plan.hold = (t.plan.hold || 0) + dt;
      if (t.plan.hold > 0.35) g.fire();
    }
  };

  const spending = (p) => S.SPENDING.find((x) => x.id === p.spend) || S.SPENDING[2];

  S.cpuShop = function (p) {
    const style = spending(p), k = SKILL[p.level], own = (id) => p.inv[id] || 0;
    let wallet = p.cash * style.share;
    const buy = (id) => {
      const it = S.ITEM[id];
      if (wallet < it.price) return false;
      wallet -= it.price; p.cash -= it.price;
      p.inv[id] = own(id) + it.bundle;
      return true;
    };
    let wish = ['missile', 'babynuke', 'mirv', 'napalm', 'roller', 'babyroller', 'leapfrog', 'nuke', 'heavyroller', 'deathshead', 'hotnapalm', 'funky'];
    if (!k) wish = S.WEAPONS.slice(1).concat(S.GEAR).map((i) => i.id); // morons buy anything at all
    else {
      if (!own('riotcharge')) buy('riotcharge');
      if (own('missile') < 5) buy('missile');
      if (k.smart) {
        if (own('parachute') < 2 && wallet > 7000) buy('parachute');
        const shields = k.smart === 2 ? ['heavy', 'force', 'shield'] : ['force', 'shield'];
        const have = () => shields.reduce((n, id) => n + own(id), 0);
        while (have() < style.shields && wallet > 14000 && shields.some(buy));
        if (!own('battery') && wallet > 16000) buy('battery');
        if (wallet > 80000) wish = ['babynuke', 'mirv', 'nuke', 'deathshead', 'hotnapalm'];
      }
    }
    for (let i = 0; i < 400; i++) {
      const can = wish.filter((id) => S.ITEM[id].price <= wallet && own(id) < (id === 'tracer' ? 20 : style.stock));
      if (!can.length) break;
      buy(pick(can));
    }
    p.startShield = ['heavy', 'force', 'shield', 'mag'].find((id) => p.inv[id] > 0) || null;
    p.chuteOn = true;
  };
})(typeof window !== 'undefined' ? window : globalThis);
