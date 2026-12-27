// The dungeon: a room played by Sine of Our Times. feed.js tells it what the plugin is doing, 30 times a second, and it draws a 384 x 216 picture from it:
// the room lit by each light apart, added up, then brought down to 96 colours with a dither.
export function dungeon(data) {
  const { w: W, h: H } = data, dots = W * H, canvas = document.getElementById("dungeon"), g = canvas.getContext("2d", { alpha: false }), words = document.getElementById("dungeonSays");
  canvas.width = W; canvas.height = H;
  const picture = g.createImageData(W, H), out = new Uint32Array(picture.data.buffer);

  // ---- as big as fits, in whole steps, so every dot is the same size ----
  function fit() {
    const dpr = window.devicePixelRatio || 1, k = Math.max(1, Math.floor(Math.min(innerWidth * dpr / W, innerHeight * dpr / H) + 0.001));
    canvas.style.width = W * k / dpr + "px"; canvas.style.height = H * k / dpr + "px";
  }
  addEventListener("resize", fit); fit();
  const whole = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); };
  document.addEventListener("dblclick", whole);
  document.addEventListener("keydown", e => { if (e.key === "f" || e.key === "F") whole(); });
  let still = 0;
  const pointer = () => { document.body.style.cursor = ""; clearTimeout(still); still = setTimeout(() => { document.body.style.cursor = "none"; }, 1500); };
  document.addEventListener("pointermove", pointer); pointer();

  // ---- what Sine says ----
  const sine = { at: -1e9, linked: -1e9, taken: null, beat: 0, ring: 0 };
  const hands = [{ from: [183, 157], rest: [167, 160], at: [167, 160], knob: 0, value: 0.5, until: 0 }, { from: [201, 157], rest: [217, 160], at: [217, 160], knob: 0, value: 0.5, until: 0 }];
  const KNOBS = [[141, 149, 157], [228, 236, 244]], turned = [[-0.4, 0.4, 0], [0.4, -0.4, 0]];
  let now = performance.now(), strikes = null;
  const levelOf = m => (m >> 5) & 7, round = (m, by) => ((m << by) | (m >> (8 - by))) & 255;
  const runes = data.runes.map(() => ({ level: 0, glow: 0, new: 0 }));
  let lit = 0;
  const LEFT = ["pitch", "length", "ring", "interval", "drive", "place", "beat", "fold", "strain", "tube_input", "ends", "strike", "damp"], right = {};
  // A control was moved: which hand, and which of its three knobs. The left has Tones and Tube, the right the rest.
  function moved(id, value) {
    if (/_(patch|target|source|reset|example)$|^fine$/.test(id)) return;
    const k = LEFT.indexOf(id), side = k >= 0 ? 0 : 1, knob = k >= 0 ? k % 3 : right[id] ??= Object.keys(right).length % 3, h = hands[side];
    if (/^(strike|damp)$/.test(id) && value < 0.5) return;
    h.knob = knob; h.value = value; h.until = performance.now() + 1800; turned[side][knob] = value * 2 - 1;
  }
  // What the plugin is doing now (Capsule.h, feed): { sounding: [1], beating: [b], memory: [taken, bits, before 1 to 6], strike: [hits, force, ring] }
  function told(m) {
    now = performance.now(); sine.linked = now;
    if (m.sounding[0] < 0.5) return;
    const [taken, memory, ...past] = m.memory, [hits, force, ring] = m.strike, by = (taken - sine.taken) & 255;
    // The first word, or it was loaded again: the eight runes are the eight steps, from the one it is on.
    if (sine.taken === null || by > past.length) { lit = 0; runes.forEach((r, k) => { r.level = levelOf(round(memory, k)); r.new = 0; }); }
    else for (let k = by - 1; k >= 0; k--) {
      // A few steps can come at once when they are quick.
      lit = (lit + 1) % 8; hands[1].tapped = now;
      const r = runes[lit], level = levelOf(k === 0 ? memory : past[k - 1]);
      if (level !== r.level) { r.level = level; r.new = 1; }
    }
    sine.taken = taken;
    if (strikes !== null && hits > strikes) hit(force);
    strikes = hits;
    sine.beat = m.beating[0]; sine.ring = ring; sine.at = now;
  }

  // ---- the bell: thrown by each strike, and swinging as far as it still rings ----
  const bell = { swing: 0, turn: 0, loudest: 0, left: 1, angle: 0, shine: 0 };
  function hit(force) {
    const was = bell.swing;
    bell.swing = Math.min(10, Math.max(was * 0.7 + 5 * force, 4 + 6 * force));
    // From rest it sets off from the middle. If it is still going it is thrown on from where it is.
    if (was < 1) bell.turn = 0;
    else bell.turn = Math.asin(Math.max(-1, Math.min(1, bell.angle / bell.swing)));
    bell.start = bell.swing; bell.loudest = 0; bell.left = 1; bell.shine = 1;
  }

  const pic = src => new Promise((done, no) => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); done(x.getImageData(0, 0, i.width, i.height)); }; i.onerror = no; i.src = "data:image/png;base64," + src; });
  const light = p => { const n = p.width * p.height, a = new Float32Array(3 * n), t = Float32Array.from({ length: 256 }, (_, i) => data.top * (i / 255) ** 2); for (let i = 0; i < n; i++) { a[3 * i] = t[p.data[4 * i]]; a[3 * i + 1] = t[p.data[4 * i + 1]]; a[3 * i + 2] = t[p.data[4 * i + 2]]; } return a; };
  Promise.all([data.base, ...data.torch, data.stone, data.flags, data.bell, data.bellMask].map(pic)).then(([base, t1, t2, stone, flags, bellPic, bellMask]) => {
    const room = light(base), torch = [light(t1), light(t2)], rock = light(stone), bells = light(bellPic), sum = new Float32Array(3 * dots);
    const [bx, by, bw, bh] = data.box, sheet = bellPic.width;
    // A light's strength to what the eye sees, 0 to 63, then the nearest of the 96 colours.
    const seen = Float32Array.from({ length: 4097 }, (_, i) => 63 * (1 - Math.exp(-i / 1024 * 1.55)) ** 0.8);
    const colour = new Uint32Array(1 << 18), P = data.palette;
    for (let r = 0, k = 0; r < 64; r++) for (let gr = 0; gr < 64; gr++) for (let b = 0; b < 64; b++, k++) {
      let best = 1e9, is = 0;
      for (let p = 0; p < P.length; p++) { const x = P[p][0] - r * 4.0476, y = P[p][1] - gr * 4.0476, z = P[p][2] - b * 4.0476, d = 0.3 * x * x + 0.56 * y * y + 0.2 * z * z; if (d < best) { best = d; is = p; } }
      colour[k] = 0xff000000 | P[is][2] << 16 | P[is][1] << 8 | P[is][0];
    }
    const dither = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v / 16 - 0.47) * 1.9 + 0.5);
    // What each rune lights when it glows: the stone round it, and the air.
    const glows = data.runes.map(([x, y]) => {
      const at = [], much = [];
      for (let Y = Math.max(0, Math.floor(y - 34)); Y < Math.min(H, y + 34); Y++) for (let X = Math.floor(x - 34); X < x + 34; X++) {
        const i = Y * W + X, d2 = (X - x) ** 2 + (Y - y) ** 2, on = flags.data[4 * i + 1] ? 0 : 0.62 / (1 + (d2 + 50) / 121), air = 0.24 * Math.exp(-((Math.sqrt(d2) / 8) ** 1.25)), edge = Math.max(0, 1 - d2 / 1156);
        const v = [0.12, 0.75, 0.68].map((c, k) => (rock[3 * i + k] * c * on + [0.1, 0.7, 0.65][k] * air) * edge);
        if (v[1] > 0.0015) { at.push(3 * i); much.push(...v); }
      }
      return { at: Uint32Array.from(at), much: Float32Array.from(much) };
    });
    const glyphs = data.glyphs.map(t => t.split("|").flatMap((row, y) => [...row].flatMap((c, x) => c === "#" ? [[x - 2, y - 3]] : [])));
    const put = (x, y, r, gr, b) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = 3 * (y * W + x); sum[i] = r; sum[i + 1] = gr; sum[i + 2] = b; };
    const isPlayer = (x, y) => flags.data[4 * (Math.round(y) * W + Math.round(x))] > 0;

    let last = performance.now(), t = 0, flame = 0.4, glare = 0.4, flutter = 0;
    function flameAt(x, y, k) {
      const tall = 0.42 + 0.78 * flame + 0.05 * Math.sin(t * 13 + 2 * k), wide = 0.72 + 0.34 * flame;
      for (const [w, h, r, gr, b, sway] of [[6.2, 21, 0.8, 0.2, 0.05, 2.2], [4.7, 16, 1, 0.46, 0.08, 1.6], [3.2, 11, 1, 0.78, 0.25, 1], [1.8, 6, 1, 0.97, 0.78, 0.4]]) {
        const high = h * tall;
        for (let Y = Math.floor(y - 1 - high); Y <= y + 1; Y++) {
          const up = (y - 1 - Y) / high; if (up <= -0.1 || up >= 1) continue;
          const half = w * wide * Math.sqrt(Math.max(0, Math.min(1, up + 0.12))) * Math.min(1, 1 - up) ** 0.8 * 1.75, mid = x + sway * Math.sin(up * 4.2 + x - t * 7 + 1.3 * k) * up;
          for (let X = Math.ceil(mid - half); X <= mid + half; X++) put(X, Y, r, gr, b);
        }
      }
    }
    function arm(h, side) {
      const [sx, sy] = h.from, [hx, hy] = h.at, dots = new Map();
      for (let i = 0; i <= 40; i++) {
        const u = i / 40, x = sx + (hx - sx) * u, y = sy + (hy - sy) * u + 4 * Math.sin(u * Math.PI), r = 4.6 - 1.2 * u;
        for (let Y = Math.ceil(y - r); Y <= y + r; Y++) for (let X = Math.ceil(x - r); X <= x + r; X++) if ((X - x) ** 2 + (Y - y) ** 2 < r * r && !isPlayer(X, Y)) dots.set(Y * W + X, Y - y);
      }
      const bright = 0.45 + 0.55 * glare;
      for (const [i, d] of dots) {
        const rim = !dots.has(i - W), under = !dots.has(i + W), k = rim ? 0 : under ? 0.35 : 1 - 0.09 * (d + 3);
        const X = i % W, Y = (i - X) / W;
        if (rim) put(X, Y, 0.45 * bright, 0.20 * bright, 0.10 * bright); else put(X, Y, 0.115 * k * bright + 0.01, 0.030 * k * bright + 0.006, 0.10 * k * bright + 0.012);
      }
      for (let Y = -2; Y <= 2; Y++) for (let X = -2; X <= 2; X++) if (X * X + Y * Y < 6) { const lit = Y < 0 ? 1 : 0.55; put(Math.round(hx) + X, Math.round(hy) + Y, 0.62 * lit * bright, 0.34 * lit * bright, 0.2 * lit * bright); }
    }

    function frame() {
      requestAnimationFrame(frame);
      try { draw(); } catch (error) { words.textContent = `The dungeon tripped: ${error.message}`; }
    }
    function draw() {
      const time = performance.now(), dt = Math.min(0.1, (time - last) / 1000); last = time; t += dt;
      const ease = s => 1 - Math.exp(-dt / s), heard = time - sine.at < 1500;

      // Torches: tall when the two tones are together, low when they cancel. Quick beating shows in the flame more than in
      // the room's light, so the whole picture never flashes.
      const swell = heard ? 0.5 + 0.5 * sine.beat : 0.3;
      flame += (swell - flame) * ease(0.02);
      flutter += ((Math.random() - 0.5) * 0.12 - flutter) * ease(0.05);
      glare += (0.32 + 0.98 * swell - glare) * ease(0.09);
      const g1 = Math.max(0, glare + flutter), g2 = Math.max(0, glare - flutter * 0.7), a = torch[0], b = torch[1];
      for (let i = 0; i < 3 * dots; i++) sum[i] = room[i] + a[i] * g1 + b[i] * g2;

      // The bell. It swings a little under twice in three seconds, and dies with the sound.
      const ring = heard ? sine.ring : 0;
      bell.loudest = Math.max(bell.loudest, ring);
      if (bell.swing > 0) {
        const left = bell.loudest > 0.002 ? (ring / bell.loudest) ** 0.3 : 0;
        bell.left += (left - bell.left) * ease(left > bell.left ? 0.25 : 0.7);
        bell.swing = Math.min(bell.swing, Math.max(bell.start * bell.left, 0)); if (bell.swing < 0.6) bell.swing = 0;
        bell.turn += dt * 2 * Math.PI / 1.7;
      }
      bell.angle = bell.swing * Math.sin(bell.turn);
      bell.shine += (Math.min(1, ring) - bell.shine) * ease(0.15);
      const pose = Math.max(0, Math.min(20, Math.round(bell.angle) + 10)), more = 1 + 1.15 * bell.shine;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = 3 * ((y + by) * W + x + bx); if (!flags.data[4 * (i / 3) + 1]) continue;
        const from = pose * bw + x, j = 3 * (y * sheet + from), k = j + 3 * bh * sheet, l = k + 3 * bh * sheet, m = bellMask.data[4 * (y * sheet + from)] ? more : 1, gold = m > 1 ? 0.10 * bell.shine : 0;
        for (let c = 0; c < 3; c++) sum[i + c] = (bells[j + c] + bells[k + c] * g1 + bells[l + c] * g2) * m;
        if (gold) { sum[i] += gold; sum[i + 1] += 0.62 * gold; sum[i + 2] += 0.2 * gold; }
      }

      // The runes: the step it is on, the two before it fading, and gold for one that has just been rewritten.
      runes.forEach((r, k) => {
        const back = (lit - k + 8) % 8, want = sine.taken === null ? 0.2 : back === 0 ? 1.2 : back === 1 ? 0.72 : back === 2 ? 0.45 : 0.3;
        r.glow += (want - r.glow) * ease(want > r.glow ? 0.02 : 0.12); r.new *= Math.exp(-dt / 0.9);
        const [x, y] = data.runes[k], n = Math.min(1, r.new * 1.4), much = Math.max(0, r.glow - 0.3) + 0.5 * n, { at, much: of } = glows[k];
        if (much > 0.01) for (let i = 0; i < at.length; i++) { const j = at[i], mid = of[3 * i + 1]; sum[j] += much * (of[3 * i] * (1 - n) + mid * n); sum[j + 1] += much * mid * (1 - 0.35 * n); sum[j + 2] += much * of[3 * i + 2] * (1 - 0.85 * n); }
        const red = (r.glow > 1 ? 0.5 : 0) + 0.12 * r.glow, v = r.glow;
        for (const [dx, dy] of glyphs[r.level]) put(Math.round(x) + dx, Math.round(y) + dy, red * (1 - n) + 1.5 * n, (0.8 * v + (v > 1 ? 0.25 : 0)) * (1 - n) + 0.95 * n, (0.72 * v + (v > 1 ? 0.3 : 0)) * (1 - n) + 0.25 * n);
      });
      flameAt(118, 74, 0); flameAt(266, 74, 1);

      // The desk's knobs, and the hands on them.
      KNOBS.forEach((xs, side) => xs.forEach((x, k) => {
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dx * dx + dy * dy < 7) put(x + dx, 157 + dy, 0.02, 0.018, 0.018);
        const a = turned[side][k] * 2.3; put(Math.round(x + 1.7 * Math.sin(a)), Math.round(157 - 1.7 * Math.cos(a)), 1, 0.9, 0.65);
      }));
      hands.forEach((h, side) => {
        // Turning a control: on that knob, going round with it. Otherwise he plays along: the left hand rises and falls
        // with the beating, and the right one taps the desk at each step of Memory, further along for a higher level.
        const busy = time < h.until, a = (h.value * 2 - 1) * 2.3, since = (time - (h.tapped ?? -1e9)) / 1000;
        const plays = side === 0 ? [KNOBS[0][1] + 5 * flame, 161 - 7 * flame] : [KNOBS[1][0] + 16 * runes[lit].level / 7, 160.5 - 7 * Math.min(1, since / 0.28) * (since < 4 ? 1 : 0)];
        const to = busy ? [KNOBS[side][h.knob] + 3 * Math.sin(a), 160 - 2.5 * Math.cos(a)] : heard ? plays : h.rest, e = ease(busy ? 0.05 : side ? 0.05 : 0.09);
        h.at[0] += (to[0] - h.at[0]) * e; h.at[1] += (to[1] - h.at[1]) * e;
        arm(h, side);
      });

      for (let i = 0, y = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const d = dither[(y & 3) * 4 + (x & 3)], j = 3 * i;
        const r = Math.min(63, Math.max(0, seen[Math.min(4096, sum[j] * 1024) | 0] + d | 0)), gr = Math.min(63, Math.max(0, seen[Math.min(4096, sum[j + 1] * 1024) | 0] + d | 0)), bl = Math.min(63, Math.max(0, seen[Math.min(4096, sum[j + 2] * 1024) | 0] + d | 0));
        out[i] = colour[r << 12 | gr << 6 | bl];
      }
      g.putImageData(picture, 0, 0);
      const say = heard ? "" : time - sine.linked < 1500 ? "Sine of Our Times is there, but its sound isn't running" : "Waiting for Sine of Our Times. Load it in Logic or Bitwig";
      if (words.textContent !== say) words.textContent = say;
    }
    dungeon.look = { sine, bell, runes, hands, get lit() { return lit; }, get flame() { return flame; } };
    requestAnimationFrame(frame);
  });
  return { told, moved };
}
