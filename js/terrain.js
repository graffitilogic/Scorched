// Destructible bitmap terrain. Every pixel is solid or air, and unsupported dirt falls.
(function (root) {
  const S = root.Scorch, W = S.W, H = S.H;
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16));
  const pack = (r, g, b) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0; // little-endian RGBA

  class Terrain {
    constructor() {
      this.solid = new Uint8Array(W * H);
      this.color = new Uint32Array(W * H);
      this.loose = new Uint8Array(W); // columns that may contain floating dirt
      this.changed = true;
    }

    generate(theme, shape) {
      this.pal = theme.dirt.map(rgb);
      const shapes = ['hills', 'mountains', 'valley', 'plains', 'cliffs'];
      if (!shapes.includes(shape)) shape = shapes[(Math.random() * shapes.length) | 0];
      const amp = { hills: 90, mountains: 170, valley: 70, plains: 22, cliffs: 110 }[shape];
      const h = new Float32Array(W);
      let total = 0;
      for (let o = 0; o < 7; o++) {
        const f = (o + 0.6 + Math.random() * 0.8) * (shape === 'mountains' ? 1.5 : 1);
        const a = Math.random() / Math.pow(o + 1, 0.95), ph = Math.random() * 6.283;
        total += a;
        for (let x = 0; x < W; x++) h[x] += a * Math.sin((x / W) * 6.283 * f + ph);
      }
      const base = 350;
      for (let x = 0; x < W; x++) {
        let v = (h[x] / total) * amp * 1.5;
        if (shape === 'valley') v += Math.cos((x / W) * 6.283) * 110 - 10;
        if (shape === 'cliffs') v = Math.round(v / 55) * 55 + (h[x] / total) * 14;
        if (shape === 'mountains') v += Math.sin(x * 0.11) * 3 + Math.sin(x * 0.27) * 2;
        h[x] = Math.max(150, Math.min(H - 45, base - v));
      }
      for (let pass = 0; pass < 2; pass++)
        for (let x = 1; x < W - 1; x++) h[x] = (h[x - 1] + h[x] * 2 + h[x + 1]) / 4;
      this.solid.fill(0);
      this.color.fill(0);
      for (let x = 0; x < W; x++)
        for (let y = Math.round(h[x]); y < H; y++) this.put(x, y, y - h[x]);
      this.loose.fill(0);
      this.changed = true;
    }

    put(x, y, depth) {
      const [a, b, c] = this.pal;
      const n = ((x * 7919 + y * 104729) ^ (x * y)) & 7;
      const d = depth + n * 1.6;
      const lerp = (p, q, t) => p.map((v, i) => (v + (q[i] - v) * t) | 0);
      let col = d < 9 ? a : d < 26 ? lerp(a, b, (d - 9) / 17) : lerp(b, c, Math.min(1, (d - 26) / 230));
      const k = 1 + (n - 3.5) * 0.018;
      this.solid[y * W + x] = 1;
      this.color[y * W + x] = pack(Math.min(255, col[0] * k), Math.min(255, col[1] * k), Math.min(255, col[2] * k));
    }

    at(x, y) {
      x |= 0; y |= 0;
      if (x < 0 || x >= W || y < 0) return 0;
      return y >= H ? 1 : this.solid[y * W + x];
    }

    top(x) {
      x = Math.max(0, Math.min(W - 1, x | 0));
      for (let y = 0; y < H; y++) if (this.solid[y * W + x]) return y;
      return H;
    }

    // Visit each pixel inside a circle; test(dx, dy) can narrow it.
    circle(cx, cy, r, fn, test) {
      cx = Math.round(cx); cy = Math.round(cy);
      for (let dx = -Math.ceil(r); dx <= r; dx++) {
        const x = cx + dx;
        if (x < 0 || x >= W) continue;
        const h = Math.floor(Math.sqrt(Math.max(0, r * r - dx * dx)));
        for (let y = Math.max(0, cy - h); y <= Math.min(H - 1, cy + h); y++)
          if (!test || test(dx, y - cy)) fn(x, y);
        this.loose[x] = 1;
      }
      this.changed = true;
    }

    carve(cx, cy, r, test) {
      this.circle(cx, cy, r, (x, y) => { this.solid[y * W + x] = 0; this.color[y * W + x] = 0; }, test);
    }

    fill(cx, cy, r, test) {
      this.circle(cx, cy, r, (x, y) => { if (!this.solid[y * W + x]) this.put(x, y, 14 + (y - cy + r) * 0.3); }, test);
    }

    // Move all floating dirt down one pixel. Returns true while anything moved.
    settle() {
      const s = this.solid, c = this.color;
      let any = false;
      for (let x = 0; x < W; x++) {
        if (!this.loose[x]) continue;
        let moved = false;
        for (let i = (H - 2) * W + x; i >= 0; i -= W) {
          if (s[i] && !s[i + W]) {
            s[i + W] = 1; c[i + W] = c[i]; s[i] = 0; c[i] = 0;
            moved = true;
          }
        }
        if (moved) any = true; else this.loose[x] = 0;
      }
      if (any) this.changed = true;
      return any;
    }
  }
  S.Terrain = Terrain;
})(typeof window !== 'undefined' ? window : globalThis);
