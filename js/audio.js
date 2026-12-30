// Small synthesised sound set. No audio files.
(function () {
  const S = window.Scorch;
  let ctx, out, noise, last = {};
  const A = (S.audio = { muted: false });
  try { A.muted = localStorage.getItem('scorched.muted') === '1'; } catch (e) {}

  A.unlock = () => {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      ctx = new C();
      out = ctx.createGain(); out.gain.value = 0.35;
      const comp = ctx.createDynamicsCompressor();
      out.connect(comp); comp.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
  };
  A.toggle = () => {
    A.muted = !A.muted;
    try { localStorage.setItem('scorched.muted', A.muted ? '1' : '0'); } catch (e) {}
  };

  const env = (vol, dur) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    g.connect(out);
    return g;
  };
  const tone = (type, f0, f1, dur, vol, delay = 0) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
    o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur);
  };
  const hiss = (f0, f1, dur, vol) => {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noise; s.loop = true; f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, ctx.currentTime);
    f.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + dur);
    s.connect(f); f.connect(env(vol, dur)); s.start(); s.stop(ctx.currentTime + dur);
  };

  A.play = (name, v = 0) => {
    if (!ctx || A.muted) return;
    const now = ctx.currentTime;
    if (now - (last[name] || -1) < 0.04) return; // don't stack identical sounds
    last[name] = now;
    switch (name) {
      case 'fire': hiss(1800, 200, 0.25, 0.7); tone('square', 180 + v * 120, 50, 0.18, 0.25); break;
      case 'boom': { const d = 0.35 + v * 0.013; hiss(1400, 50, d, 1.1); tone('sine', 130, 28, d, 0.9); break; }
      case 'beam': tone('sine', 220, 1760, 1.2, 0.3); tone('triangle', 330, 2640, 1.2, 0.12); break;
      case 'poof': hiss(1200, 150, 0.9, 0.6); break;
      case 'laser': tone('sawtooth', 1500, 120, 0.5, 0.3); break;
      case 'split': tone('square', 500, 1100, 0.12, 0.15); break;
      case 'tink': tone('triangle', 1500, 900, 0.1, 0.25); break;
      case 'thud': tone('sine', 110, 40, 0.18, 0.6); break;
      case 'chute': hiss(3000, 500, 0.3, 0.25); break;
      case 'dig': hiss(500, 120, 0.7, 0.5); break;
      case 'burn': hiss(900, 300, 2.6, 0.45); break;
      case 'shield': tone('sine', 300, 900, 0.25, 0.25); break;
      case 'turn': tone('square', 660, 660, 0.07, 0.1); break;
      case 'tick': tone('square', 900, 900, 0.025, 0.05); break;
      case 'buy': tone('square', 700, 1050, 0.08, 0.1); break;
      case 'no': tone('square', 160, 120, 0.14, 0.14); break;
      case 'win': [392, 494, 587, 784].forEach((f, i) => tone('square', f, f, 0.18, 0.12, i * 0.13)); break;
    }
  };
})();
