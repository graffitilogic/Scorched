// Game rules and simulation. No DOM in here, so it also runs under Node for tests.
(function (root) {
  const S = root.Scorch, W = S.W, H = S.H;
  const STEP = 1 / 120, VMAX = 450, WIND = 2.4, BARREL = 14;
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[(Math.random() * a.length) | 0];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  Object.assign(S, { VMAX, WIND, rand, pick, clamp });

  S.PAY = { damage: 30, kill: 4000, win: 5000, showUp: 2000, suicide: 2000 };

  const GRUDGE = (S.GRUDGE = 25); // damage taken from one rival before it becomes personal

  // Computer players talk according to their skill level. Humans use the shared lines.
  const voiceOf = (t) => (t.p.type === 'cpu' ? t.p.level : null);

  // Lines are dealt from shuffled decks, so none repeats until its deck has run out.
  // S.decks holds what is left; the browser saves it, so this carries over between games.
  S.decks = {};
  S.deal = (kind, named, voice) => {
    const fits = (l) => named || !l.includes('{name}');
    const v = S.VOICES[voice], own = v && (v.lines[kind] || (v.mix === 1 && v.lines.fire));
    const mine = own && own.some(fits) && Math.random() < v.mix, all = mine ? own : S.SAY[kind];
    const key = mine ? voice + '.' + (v.lines[kind] ? kind : 'fire') : kind;
    let deck = (S.decks[key] || []).filter((l) => all.includes(l));
    if (!deck.some(fits)) {
      const fresh = all.filter((l) => !deck.includes(l)).map((l) => [Math.random(), l]).sort((a, b) => a[0] - b[0]);
      deck = deck.concat(fresh.map((x) => x[1]));
    }
    const line = deck.splice(deck.findIndex(fits), 1)[0];
    S.decks[key] = deck;
    return line;
  };

  S.BOMBLET = { r: 18, dmg: 45, speed: [80, 230] }; // thrown by a scattering wreck

  S.makePlayer = (o, i) => Object.assign({
    index: i, color: S.COLORS[i].hex, cash: 0, score: 0, kills: 0, wins: 0,
    inv: {}, grudges: {}, startShield: null, chuteOn: true,
  }, o);

  class Game {
    constructor(players, opts) {
      this.players = players;
      this.opts = Object.assign({ rounds: 5, cash: 10000, wind: 'breezy', walls: 'none', gravity: 150, land: 'random', wild: true, chatter: 'normal' }, opts);
      players.forEach((p) => (p.cash = this.opts.cash));
      this.round = 0;
      this.terrain = new S.Terrain();
      this.sound = () => {};
      this.onRoundEnd = () => {};
      this.state = 'idle';
      this.tanks = [];
      this.clear();
    }

    clear() {
      this.proj = []; this.booms = []; this.fluid = []; this.beams = [];
      this.fx = []; this.texts = []; this.traces = [];
      this.cells = new Set();
      this.shake = 0; this.acc = 0; this.time = 0; this.quiet = 0; this.settleT = 0;
    }

    startRound() {
      this.round++;
      this.clear();
      this.theme = pick(S.THEMES);
      this.terrain.generate(this.theme, this.opts.land);
      const walls = this.opts.walls === 'random' ? pick(['none', 'wrap', 'bounce']) : this.opts.walls;
      this.walls = walls;
      this.gravity = this.opts.gravity;
      this.windMax = { none: 0, breezy: 5, gusty: 10 }[this.opts.wind];
      this.wind = Math.round(rand(-this.windMax, this.windMax));

      const n = this.players.length, slot = (W - 60) / n;
      const seats = this.players.map((_, i) => i).sort(() => Math.random() - 0.5);
      this.tanks = this.players.map((p, i) => {
        const x = Math.round(30 + slot * (seats[i] + 0.5) + rand(-0.25, 0.25) * slot);
        const y = this.levelPad(x);
        p.earned = 0;
        for (const k in p.grudges) p.grudges[k] *= 0.5; // old wounds fade between rounds
        return {
          p, x, y, hp: 100, alive: true, angle: x < W / 2 ? 60 : 120, power: 400,
          weapon: 'babymissile', shield: null, fall: 0, vy: 0, chute: false, say: null,
        };
      });
      this.tanks.forEach((t) => {
        if (t.p.startShield && t.p.inv[t.p.startShield] > 0) this.raiseShield(t, t.p.startShield);
      });
      this.order = this.tanks.slice().sort(() => Math.random() - 0.5);
      this.turn = -1;
      this.turns = 0; this.calm = 0;
      this.nextTurn();
    }

    levelPad(x) {
      let sum = 0;
      for (let i = -11; i <= 11; i++) sum += this.terrain.top(x + i);
      const y = Math.round(sum / 23), T = this.terrain;
      for (let i = -11; i <= 11; i++) {
        const c = clamp(x + i, 0, W - 1);
        for (let yy = 0; yy < y; yy++) { T.solid[yy * W + c] = 0; T.color[yy * W + c] = 0; }
        for (let yy = y; yy < H && !T.solid[yy * W + c]; yy++) T.put(c, yy, yy - y);
      }
      T.changed = true;
      return y - 1; // y is the tank's bottom pixel row
    }

    get current() { return this.order && this.order[this.turn]; }
    get alive() { return this.tanks.filter((t) => t.alive); }
    get humansAlive() { return this.tanks.some((t) => t.alive && t.p.type === 'human'); }
    // Damage weakens the gun. In a stalemate everyone slowly gets reserve power, or two
    // wrecks on opposite sides of the map could fall short of each other forever.
    maxPower(t) { return Math.min(1000, Math.max(50, Math.round(t.hp * 10)) + this.stale * 75); }

    // Full laps of the turn order since anyone died, not counting the first five.
    get stale() { return Math.max(0, Math.floor((this.turns - this.calm) / Math.max(1, this.alive.length)) - 5); }

    nextTurn() {
      if (this.alive.length <= 1) return this.endRound();
      do this.turn = (this.turn + 1) % this.order.length; while (!this.current.alive);
      if (this.turns++) this.wind = clamp(this.wind + pick([-1, 0, 0, 1]), -this.windMax, this.windMax);
      const t = this.current;
      t.power = Math.min(t.power, this.maxPower(t));
      if (!this.ammo(t, t.weapon)) t.weapon = 'babymissile';
      if (this.stale === 1 && t.hp < 95) this.text(t.x, t.y - 26, 'reserve power', '#ffe36b');
      t.plan = null; t.think = 0;
      this.newShot(t);
      this.state = 'aim';
      if (t.p.type === 'human') this.sound('turn');
    }

    // ---- Moods ----
    newShot(by) { this.shot = { by, hit: new Set(), near: new Set(), soaked: new Set(), kills: [], self: false }; }

    say(t, kind, about, secs = 2.4) {
      const text = S.deal(kind, !!about, voiceOf(t)).replace(/\{name\}/g, () => about.p.name);
      t.say = { kind, text, t: Math.max(secs, 1 + text.length * 0.045) }; // longer lines stay up longer
    }

    // Maybe say something: p is how likely at the normal chatter setting.
    chat(t, kind, about, p, secs) {
      const c = S.CHATTER.find((x) => x.id === this.opts.chatter) || S.CHATTER[2], v = S.VOICES[voiceOf(t)];
      if (Math.random() < p * c.rate * (v ? v.rate : 1)) this.say(t, kind, about, secs);
    }

    // The living rival this tank most wants to get even with, if any.
    nemesis(t) {
      const g = t.p.grudges, foes = this.alive.filter((o) => o !== t && (g[o.p.index] || 0) >= GRUDGE);
      return foes.sort((a, b) => g[b.p.index] - g[a.p.index])[0] || null;
    }

    // Once the dust settles, the shooter and one other tank may comment on the shot.
    react() {
      const s = this.shot, by = s.by, ok = (t) => t.alive && t !== by;
      if (by.alive) {
        if (s.kills.length) {
          const old = s.kills.find((k) => k.settled);
          this.chat(by, old ? 'avenged' : 'gloat', (old || s.kills[0]).tank, old ? 0.9 : 0.75);
        } else if (s.self) this.chat(by, 'oops', null, 0.75);
        else if (!s.hit.size && !s.near.size && !s.soaked.size && s.boomed) this.chat(by, 'miss', null, 0.25);
      }
      let who = null;
      for (const [set, kind, p] of [[s.hit, 'ouch', 0.6], [s.soaked, 'shielded', 0.55], [s.near, 'phew', 0.45]]) {
        const list = [...set].filter(ok);
        if (list.length) { who = [pick(list), kind, p]; break; }
      }
      // Skip the reply if the two speech bubbles would overlap.
      if (who && !(by.say && Math.abs(by.x - who[0].x) < 300 && Math.abs(by.y - who[0].y) < 40)) this.chat(who[0], who[1], by, who[2]);
    }

    endRound() {
      this.state = 'over';
      const last = this.alive[0] || null;
      if (last) { this.pay(last.p, S.PAY.win); last.p.wins++; last.p.score += 100; }
      this.players.forEach((p) => this.pay(p, S.PAY.showUp));
      this.sound('win');
      this.onRoundEnd(last && last.p);
    }

    pay(p, n) { n = Math.round(n); p.cash = Math.max(0, p.cash + n); p.earned += n; }
    ammo(t, id) { return id === 'babymissile' ? Infinity : t.p.inv[id] || 0; }
    owned(t) { return S.WEAPONS.filter((w) => this.ammo(t, w.id) > 0); }

    cycleWeapon(t, d) {
      const list = this.owned(t), i = list.findIndex((w) => w.id === t.weapon);
      t.weapon = list[(i + d + list.length) % list.length].id;
    }

    // A fresh shield can replace a worn one, as long as it is an improvement.
    canRaise(t, id) { return t.p.inv[id] > 0 && (!t.shield || S.ITEM[id].shield.hp > t.shield.hp); }

    raiseShield(t, id) {
      if (!this.canRaise(t, id)) return false;
      const s = S.ITEM[id].shield;
      t.p.inv[id]--;
      t.shield = { id, hp: s.hp, max: s.hp, color: s.color, bounce: s.bounce, repel: s.repel, flash: 0.4 };
      this.sound('shield');
      return true;
    }

    useBattery(t) {
      if (!(t.p.inv.battery > 0) || t.hp >= 100) return false;
      t.p.inv.battery--;
      t.hp = Math.min(100, t.hp + 10);
      this.text(t.x, t.y - 26, '+10', '#7dff8a');
      this.sound('shield');
      return true;
    }

    drive(t, dir) {
      if (!(t.p.inv.fuel > 0)) return false;
      const nx = t.x + dir;
      if (nx < 12 || nx > W - 13) return false;
      if (this.tanks.some((o) => o !== t && o.alive && Math.abs(o.x - nx) < 21 && Math.abs(o.y - t.y) < 14)) return false;
      let y = t.y;
      if (this.terrain.at(nx, y)) { while (this.terrain.at(nx, y)) y--; if (t.y - y > 3) return false; }
      else { while (!this.terrain.at(nx, y + 1)) y++; if (y - t.y > 5) return false; }
      t.x = nx; t.y = y; t.p.inv.fuel--;
      return true;
    }

    center(t) { return { x: t.x, y: t.y - 5 }; }
    pivot(t) { const p = S.TANKS[t.p.tank].pivot; return { x: t.x - 10 + p[0], y: t.y - 9 + p[1] }; }
    muzzle(t, angle = t.angle) {
      const p = this.pivot(t), a = (angle * Math.PI) / 180;
      return { x: p.x + Math.cos(a) * BARREL, y: p.y - Math.sin(a) * BARREL };
    }

    fire() {
      const t = this.current;
      if (this.state !== 'aim') return;
      const w = S.ITEM[t.weapon];
      if (w.id !== 'babymissile') t.p.inv[w.id]--;
      t.power = Math.min(t.power, this.maxPower(t));
      this.state = 'busy'; this.quiet = 0; this.settleT = 0;
      const m = this.muzzle(t), a = (t.angle * Math.PI) / 180, v = (t.power / 1000) * VMAX;
      if (w.kind === 'wedge') {
        const p = this.pivot(t), half = w.r > 60 ? 0.9 : 0.75;
        this.terrain.carve(p.x, p.y, w.r, (dx, dy) => {
          let d = Math.atan2(-dy, dx) - a;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          return Math.abs(d) < half || dx * dx + dy * dy < 150;
        });
        for (let i = 0; i < 50; i++) this.spark(p.x, p.y, a + rand(-half, half), rand(80, 260), '#c9b48a', 0.5);
        this.sound('boom', 20);
      } else if (w.kind === 'plasma') {
        this.boom(t.x, t.y - 5, w.r, w.dmg, t, { immune: t, look: 'plasma' });
      } else if (w.kind === 'laser') {
        this.laser(t, m, a, w);
      } else {
        this.proj.push(this.shell(m.x, m.y, Math.cos(a) * v, -Math.sin(a) * v, w, t));
        this.sound('fire', t.power / 1000);
        for (let i = 0; i < 8; i++) this.spark(m.x, m.y, a + rand(-0.4, 0.4), rand(20, 90), '#ffd9a0', 0.3);
      }
    }

    shell(x, y, vx, vy, w, by, extra) {
      return Object.assign({ x, y, vx, vy, w, by, age: 0, left: false, kind: w.kind, r: w.r, dmg: w.dmg, trail: [], color: '#fff' }, extra);
    }

    laser(t, m, a, w) {
      const dx = Math.cos(a), dy = -Math.sin(a);
      this.beams.push({ x: m.x, y: m.y, x2: m.x + dx * 1200, y2: m.y + dy * 1200, t: 0, color: t.p.color });
      for (let d = 0; d < 1200; d += 2) {
        const x = m.x + dx * d, y = m.y + dy * d;
        if (x < 0 || x >= W || y >= H) break;
        if (y >= 0 && this.terrain.at(x, y)) this.terrain.carve(x, y, 2);
      }
      for (const o of this.alive) {
        if (o === t) continue;
        const c = this.center(o), along = (c.x - m.x) * dx + (c.y - m.y) * dy;
        const off = Math.abs((c.x - m.x) * dy - (c.y - m.y) * dx);
        if (along > 0 && off < (o.shield ? 18 : 9)) this.hurt(o, w.dmg * (0.4 + (0.6 * t.power) / 1000), t);
      }
      this.sound('laser');
    }

    boom(x, y, r, dmg, by, o = {}) {
      this.booms.push(Object.assign({ x, y, r, dmg, by, t: 0, dur: 0.28 + r * 0.007, hit: false, look: 'blast', mode: 'carve', seed: Math.random() }, o));
      this.sound('boom', r);
      if (dmg) this.shot.boomed = true;
      if (dmg) this.shake = Math.max(this.shake, Math.min(14, r * 0.13));
    }

    hurt(t, n, by, isFall) {
      if (n <= 0 || !t.alive || t.dying) return;
      if (by && by !== t) t.p.grudges[by.p.index] = Math.min(300, (t.p.grudges[by.p.index] || 0) + Math.min(n, 100));
      if (t.shield && !isFall) {
        const soak = Math.min(n, t.shield.hp);
        t.shield.hp -= soak; t.shield.flash = 0.3; n -= soak;
        if (t.shield.hp <= 0.5) { t.shield = null; this.text(t.x, t.y - 34, 'shield down', '#fff'); }
        if (n <= 0) { this.shot.soaked.add(t); return; }
      }
      n = Math.min(n, t.hp);
      t.hp -= n;
      if (t === this.shot.by) this.shot.self = true; else this.shot.hit.add(t);
      t.took = (t.took || 0) + n; // shown as one floating number once things calm down
      if (by && by !== t) { this.pay(by.p, n * S.PAY.damage); by.p.score += n; }
      if (t.hp < 0.5) { t.hp = 0; t.dying = true; t.killer = by; }
    }

    die(t, how) {
      const k = t.killer;
      t.dying = false; t.alive = false; t.shield = null;
      this.calm = this.turns;
      if (k && k !== t) {
        this.shot.kills.push({ tank: t, settled: (k.p.grudges[t.p.index] || 0) >= GRUDGE });
        k.p.grudges[t.p.index] = 0;
      }
      if (k && k !== t) { k.p.kills++; k.p.score += 50; this.pay(k.p, S.PAY.kill); }
      else this.pay(t.p, -S.PAY.suicide);
      this.chat(t, k === t ? 'selfkill' : 'die', k !== t ? k : null, 0.7);
      this.wreck(t, k, how || this.pickDeath());
    }

    // The endings in play: all of them, or just the plain pop when random explosions are off.
    get deaths() { return this.opts.wild ? S.DEATHS : S.DEATHS.slice(0, 1); }

    pickDeath() {
      const list = this.deaths;
      let n = Math.random() * list.reduce((a, d) => a + d.weight, 0);
      return list.find((d) => (n -= d.weight) < 0) || list[0];
    }

    // Blasts from a wreck hurt everyone in range, including whoever caused it.
    wreck(t, by, how) {
      const x = t.x, y = t.y - 5;
      if (how.id === 'beam') {
        this.beams.push({ column: true, x, y: t.y, t: 0, dur: 1.5, color: t.p.color, tank: t.p.tank });
        return this.sound('beam');
      }
      if (how.id === 'poof') {
        for (let i = 0; i < 45; i++) this.spark(x + rand(-7, 7), y, rand(0.9, 2.2), rand(20, 110), pick(['#ff6a1f', '#ffb52e', '#ffe36b']), 0.7, -20, rand(3, 6));
        for (let i = 0; i < 40; i++) this.spark(x + rand(-9, 9), y - rand(0, 8), rand(1.1, 2), rand(12, 55), pick(['#3a3a40', '#5a5a62', '#83838c']), 2.4, -14, rand(4, 9));
        return this.sound('poof');
      }
      for (let i = 0; i < 40; i++) this.spark(x, y, rand(0, Math.PI), rand(60, 260), i % 2 ? t.p.color : '#555', 1.2, 220);
      const next = (i) => {
        const [r, dmg] = how.pops[i];
        this.boom(x + (i ? rand(-6, 6) : 0), y, r, dmg, by, {
          onDone: () => {
            if (how.pops[i + 1]) next(i + 1);
            else if (how.bomblets) this.scatter(x, y, how.bomblets, S.BOMBLET.r, S.BOMBLET.dmg, by);
          },
        });
      };
      next(0);
    }

    scatter(x, y, n, r, dmg, by) {
      const cols = ['#ff5a5a', '#ffd84a', '#5aff7a', '#5ab8ff', '#e07aff', '#ff9a3a'];
      for (let i = 0; i < n; i++) {
        const a = rand(0.25, Math.PI - 0.25), v = rand(...S.BOMBLET.speed);
        this.proj.push(this.shell(x, y - 2, Math.cos(a) * v, -Math.sin(a) * v, S.ITEM.babymissile, by, { r, dmg, color: cols[i % 6], left: true, grace: 0.12 }));
      }
    }

    spark(x, y, a, v, color, life, g = 60, size = 2.2) {
      if (this.fx.length < 700) this.fx.push({ x, y, vx: Math.cos(a) * v, vy: -Math.sin(a) * v, color, t: 0, life: life * rand(0.6, 1.2), g, size });
    }
    text(x, y, s, color) { this.texts.push({ x, y, s, color, t: 0 }); }

    update(dt) {
      this.acc = Math.min(this.acc + dt, 0.25);
      while (this.acc >= STEP) { this.acc -= STEP; this.step(STEP); }
    }

    step(dt) {
      this.time += dt;
      this.shake = Math.max(0, this.shake - dt * 22);
      for (const f of this.fx) { f.t += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; }
      if (this.fx.length) this.fx = this.fx.filter((f) => f.t < f.life);
      for (const s of this.texts) { s.t += dt; s.y -= dt * 16; }
      if (this.texts.length) this.texts = this.texts.filter((s) => s.t < 1.4);
      for (const t of this.tanks) {
        if (t.say && (t.say.t -= dt) <= 0) t.say = null;
        if (t.shield && t.shield.flash > 0) t.shield.flash -= dt;
      }
      if (this.state === 'aim' && this.current.p.type === 'cpu') S.cpuTurn(this, this.current, dt);
      if (this.state === 'busy') this.resolve(dt);
    }

    // Order of play after a shot: shells and blasts, then falling dirt and tanks, then deaths, then next turn.
    resolve(dt) {
      for (const p of this.proj.slice()) this.moveShell(p, dt);
      this.proj = this.proj.filter((p) => !p.dead);
      for (const b of this.booms.slice()) this.stepBoom(b, dt);
      this.booms = this.booms.filter((b) => b.t < b.dur);
      for (const b of this.beams) b.t += dt;
      this.beams = this.beams.filter((b) => b.t < (b.dur || 0.6));
      if (this.fluid.length) this.stepFluid(dt);
      if (this.proj.length || this.booms.length || this.beams.length || this.fluid.length) { this.quiet = 0; this.settleT = 0; return; }

      this.settleT += dt;
      let moving = false;
      for (let i = 0; i < 1 + Math.min(4, this.settleT * 5); i++) moving = this.terrain.settle() || moving;
      for (const t of this.alive) moving = this.dropTank(t, dt) || moving;
      if (moving) { this.quiet = 0; return; }

      for (const t of this.tanks) if (t.took) { if (t.took >= 1) this.text(t.x, t.y - 22, '-' + Math.round(t.took), '#ffb3a8'); t.took = 0; }
      this.quiet += dt;
      const doomed = this.tanks.find((t) => t.dying);
      if (doomed) { if (this.quiet > 0.25) { this.quiet = 0; this.die(doomed); } return; }
      if (this.quiet > (this.alive.length <= 1 ? 1.3 : 0.45)) { this.react(); this.nextTurn(); }
    }

    dropTank(t, dt) {
      let under = 0;
      if (t.y < H - 1) for (let i = -8; i <= 8; i++) under += this.terrain.at(t.x + i, t.y + 1);
      if (t.y >= H - 1 || under >= 3) {
        if (t.fall > 4 && !t.chute) {
          this.hurt(t, (t.fall - 4) * 0.7, this.current, true);
          this.sound('thud');
        }
        t.fall = 0; t.vy = 0; t.chute = false; t.sub = 0;
        return false;
      }
      if (!t.chute && t.fall > 4 && t.p.chuteOn && t.p.inv.parachute > 0 && !t.dying) {
        t.chute = true; t.p.inv.parachute--; this.sound('chute');
      }
      t.vy = t.chute ? 55 : Math.min(260, t.vy + 260 * dt);
      t.sub = (t.sub || 0) + t.vy * dt;
      if (t.sub >= 1) { // one pixel at a time so we never sink into the ground
        const n = Math.floor(t.sub);
        t.sub -= n;
        for (let k = 0; k < n && t.y < H - 1; k++) {
          let u = 0;
          for (let i = -8; i <= 8; i++) u += this.terrain.at(t.x + i, t.y + 1);
          if (u >= 3) break;
          t.y++; t.fall++;
        }
      }
      return true;
    }

    stepBoom(b, dt) {
      b.t += dt;
      if (!b.hit && b.t > b.dur * 0.45) {
        b.hit = true;
        if (b.mode === 'carve') this.terrain.carve(b.x, b.y, b.r);
        else this.terrain.fill(b.x, b.y, b.r);
        if (b.dmg) for (const t of this.alive) {
          if (t === b.immune) continue;
          const c = this.center(t), d = Math.max(0, Math.hypot(c.x - b.x, c.y - b.y) - (t.shield ? 17 : 8));
          if (d < b.r) this.hurt(t, b.dmg * (1 - (d / b.r) * 0.85), b.by);
          else if (d < b.r + 35) this.shot.near.add(t);
        }
        for (let i = 0; i < Math.min(60, b.r); i++)
          this.spark(b.x, b.y, rand(0, 6.283), rand(b.r, b.r * 4), b.mode === 'fill' ? '#a07a4a' : pick(['#ffcf6b', '#ff8a3a', '#777']), 0.7, 160);
      }
      if (b.t >= b.dur && b.onDone) b.onDone();
    }

    // First thing at this point: a shield, a tank, or dirt.
    hitAt(x, y, p) {
      for (const t of this.tanks) {
        if (!t.alive) continue;
        const dx = x - t.x, dy = y - (t.y - 5);
        if (t === p.by && !p.left) { if (dx * dx + dy * dy > 484) p.left = true; else continue; }
        if (t.shield && !t.shield.repel && dx * dx + dy * dy < 361) return { tank: t, shield: true };
        if (Math.abs(dx) <= 10 && dy >= -5 && dy <= 6) return { tank: t };
      }
      return this.terrain.at(x, y) ? { dirt: true } : null;
    }

    moveShell(p, dt) {
      p.age += dt;
      if (p.mode === 'roll') return this.roll(p, dt);
      if (p.mode === 'dig') return this.dig(p, dt);
      let ax = this.wind * WIND, ay = this.gravity;
      for (const t of this.tanks) if (t.alive && t.shield && t.shield.repel && !(t === p.by && !p.left)) {
        const dx = p.x - t.x, dy = p.y - (t.y - 5), d = Math.hypot(dx, dy);
        if (d < 85 && d > 1) {
          const f = 1500 * (1 - d / 85);
          ax += (dx / d) * f; ay += (dy / d) * f;
          t.shield.hp -= dt * 45; t.shield.flash = 0.2;
          if (t.shield.hp <= 0) t.shield = null;
        }
      }
      const dx = p.vx * dt + 0.5 * ax * dt * dt, dy = p.vy * dt + 0.5 * ay * dt * dt, wasUp = p.vy < 0;
      p.vx += ax * dt; p.vy += ay * dt;
      if (p.kind === 'mirv' && wasUp && p.vy >= 0) return this.split(p);
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      let sx = dx / n, sy = dy / n;
      for (let i = 0; i < n; i++) {
        p.x += sx; p.y += sy;
        if (this.walls === 'wrap') { if (p.x < 0) { p.x += W; p.jump = true; } else if (p.x >= W) { p.x -= W; p.jump = true; } }
        else if (this.walls === 'bounce') {
          if (p.x < 0 || p.x >= W) { p.x = clamp(p.x, 0, W - 0.01); p.vx *= -0.9; sx = -sx; p.left = true; this.sound('tink'); }
        } else if (p.x < -160 || p.x > W + 160) { p.dead = true; this.finishTrace(p); return; }
        if (p.grace && p.age < p.grace) continue;
        const hit = p.y >= H - 1 ? { dirt: true } : this.hitAt(p.x, p.y, p);
        if (!hit) continue;
        if (hit.shield && hit.tank.shield.bounce) { this.bounceOff(p, hit.tank); return; }
        return this.impact(p, hit);
      }
      const last = p.trail[p.trail.length - 1];
      if (!last || p.jump || Math.hypot(last.x - p.x, last.y - p.y) > 4) {
        p.trail.push({ x: p.x, y: p.y, gap: !!p.jump });
        p.jump = false;
        if (p.kind !== 'tracer' && p.trail.length > 40) p.trail.shift();
      }
    }

    bounceOff(p, t) {
      let nx = p.x - t.x, ny = p.y - (t.y - 5);
      const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      const d = p.vx * nx + p.vy * ny;
      if (d < 0) { p.vx -= 1.7 * d * nx; p.vy -= 1.7 * d * ny; }
      p.x = t.x + nx * 20; p.y = t.y - 5 + ny * 20;
      t.shield.hp -= 35; t.shield.flash = 0.4;
      if (t.shield.hp <= 0) t.shield = null;
      p.bounces = (p.bounces || 0) + 1;
      this.sound('tink');
      if (p.bounces > 6) this.impact(p, { dirt: true });
    }

    split(p) {
      p.dead = true;
      const mid = (p.w.n - 1) / 2;
      for (let i = 0; i < p.w.n; i++)
        this.proj.push(this.shell(p.x, p.y, p.vx + (i - mid) * 17, p.vy, p.w, p.by, { kind: 'missile', left: true, color: '#ffd9a0' }));
      for (let i = 0; i < 20; i++) this.spark(p.x, p.y, rand(0, 6.283), rand(20, 100), '#fff', 0.4);
      this.sound('split');
    }

    finishTrace(p) {
      if (p.kind === 'tracer') this.traces.push({ color: p.by.p.color, pts: p.trail });
    }

    impact(p, hit) {
      p.dead = true;
      const w = p.w, { x, y } = p, by = p.by;
      switch (p.kind) {
        case 'tracer': this.finishTrace(p); this.sound('tink'); return;
        case 'leap': {
          const hop = p.hop || 0, vx = p.vx * 0.62, vy = -Math.max(95, Math.abs(p.vy) * 0.5);
          return this.boom(x, y, p.r + hop * 6, p.dmg, by, {
            onDone: () => { if (hop < 2) this.proj.push(this.shell(x, y - 3, vx, vy, w, by, { hop: hop + 1, left: true, grace: 0.18 })); },
          });
        }
        case 'funky': return this.boom(x, y, w.r, w.dmg, by, { look: 'funky', onDone: () => this.scatter(x, y, w.n, 21, 50, by) });
        case 'napalm': case 'liquid': return this.pour(p);
        case 'roller':
          if (hit.tank) return this.boom(x, y, p.r, p.dmg, by);
          return this.startRoll(p);
        case 'riot': return this.boom(x, y, p.r, 0, by, { look: 'riot' });
        case 'dirt': return this.boom(x, y, p.r, 0, by, { look: 'dirt', mode: 'fill' });
        case 'digger': case 'sandhog': {
          if (hit.tank && p.kind === 'sandhog') return this.boom(x, y, w.boom, w.dmg, by);
          const a0 = Math.PI / 2;
          for (let i = 0; i < w.n; i++) {
            const a = a0 + (w.n > 1 ? (i / (w.n - 1) - 0.5) * 2.4 : 0) + rand(-0.15, 0.15);
            this.proj.push(this.shell(x, y, 0, 0, w, by, { mode: 'dig', a, togo: w.len * rand(0.7, 1.1), left: true }));
          }
          return this.sound('dig');
        }
        default: return this.boom(x, y, p.r, p.dmg, by);
      }
    }

    startRoll(p) {
      p.dead = false; p.mode = 'roll'; p.left = true; p.trail = [];
      p.x = clamp(Math.round(p.x), 1, W - 2); p.y = Math.min(H - 1, Math.round(p.y));
      while (p.y > 0 && this.terrain.at(p.x, p.y)) p.y--;
      const slope = this.terrain.top(p.x + 6) - this.terrain.top(p.x - 6);
      p.dir = Math.abs(slope) > 3 ? Math.sign(slope) : Math.sign(p.vx) || 1;
      p.push = 14; p.sub = 0;
      if (!this.proj.includes(p)) this.proj.push(p);
    }

    roll(p, dt) {
      if (p.age > 14) return this.burst(p); // never ping-pong between two ledges forever
      p.sub += 150 * dt;
      while (p.sub >= 1) {
        p.sub--;
        const nx = p.x + p.dir;
        let y = p.y;
        if (nx < 1 || nx > W - 2) return this.burst(p);
        if (this.terrain.at(nx, y)) { while (y > 0 && this.terrain.at(nx, y)) y--; }
        else while (y < H - 1 && !this.terrain.at(nx, y + 1)) y++;
        const rise = p.y - y;
        if (rise > 5) return this.burst(p);
        if (rise < -7) { // off a ledge: back to free flight, then roll again on landing
          p.mode = null; p.x = nx; p.vx = p.dir * 110; p.vy = 0;
          return;
        }
        p.push = Math.min(40, p.push - (rise > 0 ? rise : rise * 0.6) - 0.06);
        p.x = nx; p.y = y;
        if (p.push <= 0) return this.burst(p);
        const c = this.hitAt(p.x, p.y - 1, p);
        if (c && c.tank) return this.burst(p);
      }
    }
    burst(p) { p.dead = true; this.boom(p.x, p.y, p.r, p.dmg, p.by); }

    dig(p, dt) {
      const n = 220 * dt;
      p.a += rand(-0.22, 0.22);
      p.x += Math.cos(p.a) * n; p.y += Math.sin(p.a) * n; p.togo -= n;
      this.terrain.carve(p.x, p.y, p.w.r);
      const hit = this.tanks.some((t) => t.alive && Math.abs(p.x - t.x) < 10 && Math.abs(p.y - t.y + 4) < 7 && p.age > 0.08);
      if (p.togo <= 0 || p.y > H - 3 || p.x < 2 || p.x > W - 3 || (hit && p.kind === 'sandhog')) {
        p.dead = true;
        if (p.kind === 'sandhog') this.boom(p.x, p.y, p.w.boom, p.w.dmg, p.by);
      }
    }

    // Napalm and liquid dirt: blobs on a 3px grid that run downhill.
    pour(p) {
      this.flowT = 0;
      for (let i = 0; i < p.w.n; i++)
        this.fluid.push({ c: clamp(Math.floor(p.x / 3), 0, W / 3 - 1), r: Math.floor(p.y / 3) - 1 - ((i / 5) | 0), dir: i % 2 ? 1 : -1, t: 0, life: p.kind === 'napalm' ? rand(2.2, 3.2) : 1.8 + i * 0.004, w: p.w, by: p.by, wait: i * 0.004 });
      this.sound(p.kind === 'napalm' ? 'burn' : 'dig');
    }

    stepFluid(dt) {
      this.flowT += dt;
      const flow = this.flowT > 0.016;
      if (flow) this.flowT = 0;
      const free = (c, r) => c >= 0 && c < W / 3 && r * 3 + 1 < H && !this.terrain.at(c * 3 + 1, r * 3 + 1) && !this.cells.has(r * 400 + c);
      for (const f of this.fluid) {
        f.t += dt;
        if (f.t < f.wait) continue;
        if (flow) {
          this.cells.delete(f.r * 400 + f.c);
          // Work up out of any dirt we were poured into.
          for (let k = 0; k < 12 && this.terrain.at(f.c * 3 + 1, f.r * 3 + 1) && f.r > 0; k++) f.r--;
          if (free(f.c, f.r + 1)) f.r++;
          else if (free(f.c + f.dir, f.r + 1)) { f.c += f.dir; f.r++; }
          else if (free(f.c - f.dir, f.r + 1)) { f.dir = -f.dir; f.c += f.dir; f.r++; }
          else if (free(f.c + f.dir, f.r)) f.c += f.dir;
          else f.dir = -f.dir;
          this.cells.add(f.r * 400 + f.c);
        }
        if (f.w.kind === 'napalm') {
          for (const t of this.tanks)
            if (t.alive && Math.abs(f.c * 3 + 1 - t.x) < 15 && Math.abs(f.r * 3 + 1 - t.y + 4) < 12) this.hurt(t, f.w.dmg * dt, f.by);
          if (Math.random() < 0.02) this.spark(f.c * 3, f.r * 3, rand(1.2, 1.9), rand(15, 45), pick(['#ff7a1a', '#ffc13a', '#555']), 0.6, -30);
        }
        if (f.t >= f.life + f.wait) {
          f.done = true;
          this.cells.delete(f.r * 400 + f.c);
          if (f.w.kind === 'liquid') this.terrain.fill(f.c * 3 + 1, f.r * 3 + 1, 2);
        }
      }
      this.fluid = this.fluid.filter((f) => !f.done);
    }
  }
  S.Game = Game;
})(typeof window !== 'undefined' ? window : globalThis);
