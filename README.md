# Scorched

A hot-seat artillery game in the spirit of the 1991 DOS game Scorched Earth. Plain HTML, CSS and JavaScript: no install, no build.

**Play:** open `index.html` in a browser.

**Test:** `node test/sim.js` (or one part: `weapons`, `aim`, `rounds`, `shop`, `moods`, `gear`, `deaths`).

| File | What it holds |
| --- | --- |
| `js/data.js` | Weapons, prices, tanks, scenery, chatter. Tweak balance here |
| `js/terrain.js` | Destructible, falling dirt |
| `js/engine.js` | Rules and physics, no browser code |
| `js/ai.js` | Computer aiming and shopping |
| `js/render.js`, `js/audio.js`, `js/ui.js` | Drawing, sound, screens and input |
