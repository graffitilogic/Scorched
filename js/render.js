// Draws a Game onto a canvas. Terrain, sky and tanks are chunky pixels; effects and text are sharp.
(function () {
  const S = window.Scorch, W = S.W, H = S.H;
  const layer = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  const mix = (h, to, k) => { const a = hex(h), b = hex(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join()})`; };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  const sprites = {};
  // 22x12: the 20x10 sprite with a one pixel outline.
  S.tankSprite = function (type, color) {
    const key = type + color;
    if (sprites[key]) return sprites[key];
    const c = layer(22, 12), g = c.getContext('2d');
    const pal = { '#': color, l: mix(color, '#ffffff', 0.55), d: mix(color, '#000000', 0.45), k: '#2b2b30', g: '#9a9aa4' };
    const rects = S.TANKS[type].rects;
    g.fillStyle = '#000';
    rects.forEach(([x, y, w, h]) => g.fillRect(x, y, w + 2, h + 2));
    rects.forEach(([x, y, w, h, p]) => { g.fillStyle = pal[p]; g.fillRect(x + 1, y + 1, w, h); });
    return (sprites[key] = c);
  };

  class Renderer {
    constructor(canvas) {
      this.canvas = canvas; this.ctx = canvas.getContext('2d');
      this.land = layer(W, H); this.landCtx = this.land.getContext('2d');
      this.img = this.landCtx.createImageData(W, H);
      this.px = new Uint32Array(this.img.data.buffer);
      this.skies = {};
    }

    sky(theme) {
      if (this.skies[theme.name]) return this.skies[theme.name];
      const c = layer(W / 2, H / 2), g = c.getContext('2d'), im = g.createImageData(W / 2, H / 2);
      const stops = theme.sky.map(hex), bands = 30;
      for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) { // ordered dither between a few bands, VGA style
        const v = (y / (H / 2)) * bands, b = Math.floor(v) + (v % 1 > (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 ? 1 : 0);
        const t = Math.min(0.9999, b / bands) * (stops.length - 1), i = Math.floor(t), f = t - i, k = (y * (W / 2) + x) * 4;
        for (let n = 0; n < 3; n++) im.data[k + n] = stops[i][n] + (stops[i + 1][n] - stops[i][n]) * f;
        im.data[k + 3] = 255;
      }
      g.putImageData(im, 0, 0);
      for (let i = 0; i < theme.stars; i++) {
        g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.7})`;
        g.fillRect((Math.random() * W) / 2 | 0, (Math.pow(Math.random(), 1.4) * H * 0.33) | 0, 1, 1);
      }
      if (theme.sun) {
        const [col, x, y, r] = theme.sun;
        g.fillStyle = col;
        for (let dy = -r / 2; dy <= r / 2; dy++) { const w = Math.round(Math.sqrt((r * r) / 4 - dy * dy)); g.fillRect(x / 2 - w, y / 2 + dy, w * 2, 1); }
      }
      return (this.skies[theme.name] = c);
    }

    draw(game) {
      const { canvas, ctx: c } = this;
      const dpr = window.devicePixelRatio || 1;
      const cw = Math.max(1, Math.round(canvas.clientWidth * dpr)), ch = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      const k = cw / W;
      c.setTransform(k, 0, 0, k, 0, 0);
      c.imageSmoothingEnabled = false;
      c.drawImage(this.sky(game.theme), 0, 0, W, H);
      if (game.shake > 0.3) c.translate((Math.random() - 0.5) * game.shake, (Math.random() - 0.5) * game.shake);

      this.path(game.traces.concat(game.proj.filter((p) => p.kind === 'tracer').map((p) => ({ color: p.by.p.color, pts: p.trail }))));
      if (game.terrain.changed) {
        this.px.set(game.terrain.color);
        this.landCtx.putImageData(this.img, 0, 0);
        game.terrain.changed = false;
      }
      c.drawImage(this.land, 0, 0);
      if (game.walls === 'bounce') { c.fillStyle = 'rgba(255,255,255,.55)'; c.fillRect(0, 0, 2, H); c.fillRect(W - 2, 0, 2, H); }

      for (const t of game.tanks) if (t.alive) this.tank(game, t);
      for (const f of game.fluid) {
        if (f.t < f.wait) continue;
        c.fillStyle = f.w.kind === 'napalm' ? ['#ff5a14', '#ff9a1f', '#ffe05a', '#ff7a1a'][(Math.random() * 4) | 0] : '#a9794a';
        const lick = f.w.kind === 'napalm' ? Math.random() * 5 : 0;
        c.fillRect(f.c * 3, f.r * 3 - lick, 3.4, 3.4 + lick);
      }
      for (const p of game.proj) this.shell(p);
      for (const b of game.booms) this.boom(b);
      for (const b of game.beams) {
        if (b.column) { this.column(b); continue; }
        const a = 1 - b.t / 0.6;
        c.globalAlpha = a; c.lineCap = 'round';
        this.line(b.x, b.y, b.x2, b.y2, b.color, 7 * a); this.line(b.x, b.y, b.x2, b.y2, '#fff', 2.5 * a);
        c.globalAlpha = 1;
      }
      for (const f of game.fx) { c.globalAlpha = Math.max(0, 1 - f.t / f.life); c.fillStyle = f.color; c.fillRect(f.x - f.size / 2, f.y - f.size / 2, f.size, f.size); }
      c.globalAlpha = 1;
      this.labels(game);
    }

    line(x1, y1, x2, y2, color, w) {
      const c = this.ctx; c.strokeStyle = color; c.lineWidth = w;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
    }

    path(list) {
      const c = this.ctx;
      c.lineWidth = 1.2; c.setLineDash([3, 3]);
      for (const t of list) {
        c.strokeStyle = t.color; c.beginPath();
        t.pts.forEach((p, i) => (i && !p.gap ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
        c.stroke();
      }
      c.setLineDash([]);
    }

    tank(game, t) {
      const c = this.ctx, p = game.pivot(t), a = (t.angle * Math.PI) / 180;
      const mx = p.x + 0.5 + Math.cos(a) * 13, my = p.y + 0.5 - Math.sin(a) * 13;
      c.lineCap = 'butt';
      this.line(p.x + 0.5, p.y + 0.5, mx, my, '#000', 4.4);
      this.line(p.x + 0.5, p.y + 0.5, mx - Math.cos(a) * 0.8, my + Math.sin(a) * 0.8, t.p.color, 2.4);
      c.drawImage(S.tankSprite(t.p.tank, t.p.color), t.x - 11, t.y - 10);
      if (t.chute) {
        c.strokeStyle = '#ddd'; c.lineWidth = 0.7; c.beginPath();
        for (const dx of [-15, -5, 5, 15]) { c.moveTo(t.x, t.y - 8); c.lineTo(t.x + dx, t.y - 33); }
        c.stroke();
        for (let i = 0; i < 4; i++) {
          c.fillStyle = i % 2 ? '#fff' : t.p.color;
          c.beginPath(); c.moveTo(t.x, t.y - 33);
          c.arc(t.x, t.y - 33, 16, Math.PI + (i * Math.PI) / 4, Math.PI + ((i + 1) * Math.PI) / 4); c.fill();
        }
      }
      if (t.shield) {
        const s = t.shield, f = s.hp / s.max;
        c.strokeStyle = s.color; c.fillStyle = s.color;
        c.globalAlpha = 0.1 + Math.max(0, s.flash); c.beginPath(); c.arc(t.x, t.y - 5, 18, 0, 6.283); c.fill();
        c.globalAlpha = 0.35 + 0.6 * f; c.lineWidth = 1 + f * 1.4;
        if (s.repel) c.setLineDash([3, 3]);
        c.beginPath(); c.arc(t.x, t.y - 5, 18, 0, 6.283); c.stroke();
        c.setLineDash([]); c.globalAlpha = 1;
      }
      if (t.hp < 45 && Math.random() < 0.08) game.spark(t.x + S.rand(-5, 5), t.y - 8, 1.6, 18, '#666', 1.1, -14);
    }

    // A destroyed tank dissolving upward in a shaft of light.
    column(b) {
      const c = this.ctx, f = b.t / b.dur, open = Math.min(1, f / 0.2), shut = f > 0.65 ? 1 - (f - 0.65) / 0.35 : 1;
      const w = 30 * open * shut;
      for (const [k, a, col] of [[1, 0.3, b.color], [0.62, 0.45, b.color], [0.3, 0.9, '#ffffff']]) {
        c.globalAlpha = a; c.fillStyle = col; c.fillRect(b.x - (w * k) / 2, 0, w * k, b.y + 1);
      }
      c.globalAlpha = Math.max(0, 1 - f * 1.5);
      c.drawImage(S.tankSprite(b.tank, b.color), b.x - 11, b.y - 10 - f * 60);
      c.fillStyle = '#fff'; c.globalAlpha = shut;
      for (let i = 0; i < 14; i++) c.fillRect(b.x + Math.sin(i * 2.4) * w * 0.6, (((i * 97 - b.t * 420) % b.y) + b.y) % b.y, 2, 5);
      c.globalAlpha = 1;
    }

    shell(p) {
      const c = this.ctx, n = p.trail.length;
      if (p.kind !== 'tracer') p.trail.forEach((q, i) => { c.globalAlpha = (i / n) * 0.5; c.fillStyle = p.color; c.fillRect(q.x - 0.8, q.y - 0.8, 1.6, 1.6); });
      c.globalAlpha = 1;
      if (p.mode === 'dig') return;
      if (p.y < 0) { // above the screen: show where it is
        const x = S.clamp(p.x, 8, W - 8);
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, 4); c.lineTo(x - 5, 12); c.lineTo(x + 5, 12); c.fill();
        c.font = '9px ui-monospace, Menlo, Consolas, monospace'; c.textAlign = 'center'; c.fillText(Math.round(-p.y), x, 22);
        return;
      }
      const r = p.kind === 'roller' ? 3.4 : p.w.r > 50 ? 3.2 : 2.3;
      c.fillStyle = '#000'; c.beginPath(); c.arc(p.x, p.y - (p.mode === 'roll' ? 2 : 0), r + 0.9, 0, 6.283); c.fill();
      c.fillStyle = p.color; c.beginPath(); c.arc(p.x, p.y - (p.mode === 'roll' ? 2 : 0), r, 0, 6.283); c.fill();
    }

    boom(b) {
      const c = this.ctx, f = b.t / b.dur, grow = Math.min(1, f / 0.45), r = b.r * (1 - Math.pow(1 - grow, 2));
      const fade = f < 0.6 ? 1 : 1 - (f - 0.6) / 0.4;
      const looks = {
        blast: ['#ff4a1a', '#ff9a24', '#ffe36b', '#ffffff'], riot: ['#6b5436', '#96774c', '#c4a673'],
        dirt: ['#4d381f', '#7a5a34', '#a07a4a'], plasma: ['#3a2bff', '#8a5bff', '#e0b8ff', '#ffffff'],
        funky: ['#ff4ad0', '#4ad8ff', '#ffe34a', '#6bff6b'],
      };
      const cols = looks[b.look], spin = Math.floor(f * 10);
      c.globalAlpha = Math.max(0, fade) * 0.95;
      for (let i = 0; i < cols.length; i++) {
        const cycle = b.r > 45 || b.look === 'funky' ? cols[(i + spin) % cols.length] : cols[i];
        c.fillStyle = cycle;
        c.beginPath(); c.arc(b.x, b.y, Math.max(0, r * (1 - i / cols.length)), 0, 6.283); c.fill();
      }
      c.globalAlpha = 1;
    }

    labels(game) {
      const c = this.ctx, cur = game.current;
      c.textAlign = 'center'; c.lineJoin = 'round';
      const put = (s, x, y, color, size = 10) => {
        c.font = `bold ${size}px ui-monospace, Menlo, Consolas, monospace`;
        const half = c.measureText(s).width / 2 + 3;
        x = S.clamp(x, half, W - half);
        c.lineWidth = 3; c.strokeStyle = 'rgba(0,0,0,.85)'; c.strokeText(s, x, y); c.fillStyle = color; c.fillText(s, x, y);
      };
      for (const t of game.tanks) {
        if (!t.alive) continue;
        const y = Math.min(H - 14, t.y + 5);
        c.fillStyle = '#000'; c.fillRect(t.x - 12, y - 1, 24, 4);
        c.fillStyle = t.hp > 60 ? '#5be36b' : t.hp > 30 ? '#ffd23a' : '#ff5a4a'; c.fillRect(t.x - 11, y, (22 * t.hp) / 100, 2);
        put(t.p.name, t.x, y + 12, t.p.color, 9);
        if (t === cur && game.state === 'aim' && !t.say) {
          const by = t.y - 34 - Math.abs(Math.sin(game.time * 4)) * 5;
          c.fillStyle = '#000'; c.beginPath(); c.moveTo(t.x, by + 9); c.lineTo(t.x - 7, by - 2); c.lineTo(t.x + 7, by - 2); c.fill();
          c.fillStyle = t.p.color; c.beginPath(); c.moveTo(t.x, by + 7); c.lineTo(t.x - 5, by - 1); c.lineTo(t.x + 5, by - 1); c.fill();
        }
      }
      for (const s of game.texts) { c.globalAlpha = Math.max(0, Math.min(1, (1.4 - s.t) * 2)); put(s.s, s.x, s.y, s.color, 12); }
      c.globalAlpha = 1;
      for (const t of game.tanks) if (t.say) {
        c.font = '10px ui-monospace, Menlo, Consolas, monospace';
        const w = c.measureText(t.say.text).width + 12, x = S.clamp(t.x - w / 2, 4, W - w - 4), y = Math.max(4, t.y - 50);
        c.fillStyle = '#000'; c.fillRect(x - 1, y - 1, w + 2, 18); c.fillStyle = '#fff'; c.fillRect(x, y, w, 16);
        c.beginPath(); c.moveTo(t.x - 4, y + 16); c.lineTo(t.x + 4, y + 16); c.lineTo(t.x, y + 22); c.fill();
        c.fillStyle = '#111'; c.textAlign = 'left'; c.fillText(t.say.text, x + 6, y + 11.5); c.textAlign = 'center';
      }
    }
  }
  S.Renderer = Renderer;
})();
