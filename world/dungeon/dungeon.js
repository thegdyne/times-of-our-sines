// The dungeon: a room played by Sine of Our Times. feed.js tells it what the plugin is doing, 30 times a second, and it draws a 384 x 216 picture from it:
// the room lit by each light apart, added up, then brought down to 160 colours with a dither. What plays what is in
// world/README.md.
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
  let now = performance.now(), strikes = null, older = false;
  // The rest of what it says, held here and followed smoothly: where the grid's targets have got to, what its sources send.
  const T = Object.fromEntries(["pitch", "interval", "beat", "fold", "drive", "input", "length", "place", "ring", "strain", "rate", "hold", "sift", "tones", "tube", "space", "coupling", "room", "strike", "damp"].map((name, i) => [name, i]));
  const START = [0.4, 0.4, 0.3, 0, 0.6, 0.7, 0.7, 0.2, 0.5, 0.3, 0.45, 0.8, 0, 0.35, 0.8, 0.3, 0.5, 2 / 6, 0, 0];
  const heardNow = { places: START.slice(), sources: Array(7).fill(0), columns: Array(4).fill(0), wave: Array(60).fill(0), overtones: Array(45).fill(-90), open: Array(45).fill(1), now: [82, 4.16, 0, 0.21, -1] };
  const at = { places: START.slice(), sources: Array(7).fill(0), columns: Array(4).fill(0), overtones: Array(45).fill(-90), open: Array(45).fill(1), loud: 0.4 };
  let controls = {};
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
  function told(m, all) {
    controls = all; older = !m.places;
    for (const k in heardNow) if (m[k]) heardNow[k] = m[k];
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

  // ---- what lasts: how awake the horned one is, and how far the wall has gone ----
  const beast = { wake: 0, since: 99, eyes: 0, up: 0, out: 0, look: 0 }, wall = { harm: 0, down: 0 };
  let shake = 0;
  let onHit = () => {};
  const bits = [];   // stones, dust, embers: { x, y, vx, vy, floor, r, g, b, life, heavy }

  // ---- the bell: thrown by each strike, and swinging as far as it still rings ----
  const bell = { swing: 0, turn: 0, loudest: 0, left: 1, angle: 0, shine: 0 };
  function hit(force) {
    const was = bell.swing;
    bell.swing = Math.min(10, Math.max(was * 0.7 + 5 * force, 4 + 6 * force));
    // From rest it sets off from the middle. If it is still going it is thrown on from where it is.
    if (was < 1) bell.turn = 0;
    else bell.turn = Math.asin(Math.max(-1, Math.min(1, bell.angle / bell.swing)));
    bell.start = bell.swing; bell.loudest = 0; bell.left = 1; bell.shine = 1; onHit(force);
    beast.wake = Math.min(1.7, beast.wake + 0.2 + 0.3 * force); beast.since = 0; shake = Math.max(shake, 1.2 * force);
  }

  const pic = src => new Promise((done, no) => { const i = new Image(); i.onload = () => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0); done(x.getImageData(0, 0, i.width, i.height)); }; i.onerror = no; i.src = "data:image/png;base64," + src; });
  const light = p => { const n = p.width * p.height, a = new Float32Array(3 * n), t = Float32Array.from({ length: 256 }, (_, i) => data.top * (i / 255) ** 2); for (let i = 0; i < n; i++) { a[3 * i] = t[p.data[4 * i]]; a[3 * i + 1] = t[p.data[4 * i + 1]]; a[3 * i + 2] = t[p.data[4 * i + 2]]; } return a; };
  Promise.all([data.base, ...data.torch, data.stone, data.flags, data.bell, data.bellMask, data.candle, data.cracks, data.wall, data.beast, data.beastMask, data.stones, data.crack].map(pic)).then(([base, t1, t2, stone, flags, bellPic, bellMask, candlePic, crackPic, wallPic, beastPic, beastMask, stonePic, crackLight]) => {
    const room = light(base), torch = [light(t1), light(t2)], rock = light(stone), bells = light(bellPic), candle = light(candlePic), fallen = light(wallPic), fur = light(beastPic), seam = light(crackLight), sum = new Float32Array(3 * dots);
    const [bx, by, bw, bh] = data.box, sheet = bellPic.width;
    // A light's strength to what the eye sees, 0 to 63, then the nearest of the 160 colours.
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
    const add = (x, y, r, gr, b) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = 3 * (y * W + x); sum[i] += r; sum[i + 1] += gr; sum[i + 2] += b; };
    const unit = v => Math.max(0, Math.min(1, v)), mix = (a, b, t) => a + (b - a) * t, blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
    const hidden = (x, y) => x < 30 || x > 353 || isPlayer(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y)));
    // A small glow in the air.
    const glow = (x, y, size, [r, gr, b], much) => { for (let Y = Math.ceil(y - 2.4 * size); Y <= y + 2.4 * size; Y++) for (let X = Math.ceil(x - 2.4 * size); X <= x + 2.4 * size; X++) { const v = much * Math.exp(-((X - x) ** 2 + (Y - y) ** 2) / (size * size)); if (v > 0.004) add(X, Y, r * v, gr * v, b * v); } };
    // The circle on the floor: each of its dots, and how far round it is. The cracks the wall still has to come. The mist.
    const circle = [], cracks = [];
    for (let i = 0; i < dots; i++) { const x = i % W, y = (i - x) / W; if (flags.data[4 * i + 2]) circle.push([3 * i, Math.atan2((y - 183) / 29, (x - 192) / 112)]); const c = crackPic.data[4 * i]; if (c) cracks.push([3 * i, c / 255]); }
    // The room is a map of the sound. Every stone has a note of its own: the floor at your feet the lowest, up the walls to the
    // highest. A stone answers when its note changes, and gets used to it if it goes on, so a steady drone settles into the floor.
    const stoneOf = new Uint16Array(dots), stones = [], before = new Uint8Array(dots);
    for (let i = 0; i < dots; i++) { const id = stonePic.data[4 * i] + 256 * stonePic.data[4 * i + 1]; stoneOf[i] = id; before[i] = stonePic.data[4 * i + 2] ? 1 : 0; if (id) { const one = stones[id] ??= { x: 0, y: 0, n: 0, heat: 0, r: 0, g: 0, b: 0 }; one.x += i % W; one.y += (i - i % W) / W; one.n++; } }
    stones.forEach((one, k) => { one.x /= one.n; one.y /= one.n; });
    // Row by row from your feet, and along each row, like keys: so a note that slides walks across the floor.
    for (const [list, from, to] of [[stones.filter(one => one.y > 121), 0, 13], [stones.filter(one => one.y <= 121), 13, 44]]) list.sort((a, b) => Math.round((b.y - a.y) / 8) || a.x - b.x).forEach((one, k) => { one.band = Math.min(44, Math.floor(mix(from, to, k / list.length))); });
    stones.forEach(one => { const up = one.band; one.c = up < 14 ? [1, 0.36, 0.09] : blend([1, 0.5, 0.16], [0.25, 0.72, 1], unit((up - 14) / 24)); });
    const usual = new Float32Array(45), rise = new Float32Array(45), say4 = new Float32Array(45);
    // Signals: each runs down its column's cable, then through the mortar to what it moves. Where it has been stays warm.
    const warm = new Float32Array(3 * dots), hot = data.ways.map(() => new Float32Array(480)), signals = [], moved4 = [0, 0, 0, 0], was4 = [0, 0, 0, 0], flare = new Float32Array(9);
    const ENDS = [[118, 97], [266, 97], [192, 5], [306, 62], [62, 48], [80, 12], [330, 12], [131, 66], [253, 66]];
    const ENDOF = [7, 8, 0, 1, 7, 4, 5, 4, 0, 3, 7, 8, 6, 0, 2, 5, 2, 6, 2, 1];   // for each target, which end: see ENDS
    const waves = [];   // from the bell, over the stones
    // The desk's four cables are the grid's four columns: how each runs, from the desk outwards.
    const ROPE = [[0.70, 0.26, 0.16], [0.46, 0.50, 0.30], [0.74, 0.55, 0.22], [0.24, 0.52, 0.55]];
    const lay = ([a, b, c, d]) => Array.from({ length: 160 }, (_, i) => { const t = i / 159, u = 1 - t; return [0, 1].map(k => (u ** 3 * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t ** 3 * d[k])); });
    const CABLES = [[[140, 176], [108, 180], [118, 140], [134, 121]], [[143, 179], [96, 196], [78, 150], [66, 124]], [[246, 176], [280, 168], [236, 146], [251, 121]], [[243, 178], [290, 186], [262, 140], [306, 126]]].map(lay);
    // Each source has a colour, and whatever it moves is moved in that colour.
    const COLOURS = [[1, 0.55, 0.12], [0.15, 0.85, 0.95], [1, 0.92, 0.35], [0.35, 1, 0.45], [0.95, 0.25, 0.45], [0.95, 0.9, 0.8], [0.62, 0.4, 1]];
    // What each room does to the light: Room, Chamber, Hall, Plate, Spring, Shimmer, Space.
    const ROOMS = [[1, 0.98, 0.95], [1.15, 0.95, 0.85], [0.95, 1, 1.1], [0.95, 1.05, 1.25], [0.8, 1.2, 0.9], [1.15, 0.85, 1.35], [0.65, 0.8, 1.5]];
    const tint = [1, 1, 1];
    const SKULL = ["..#####..", ".#######.", "#########", "#..###..#", "#..###..#", "####.####", ".#######."], JAW = [".#.#.#.#.", ".#######.", "..#####.."];
    let inStep = 0; const skullAt = [67, 138];
    let inUse = 0.42, lift = 0, candles = 1, talk = 0, step = 0, inWas = 0, chime = 0, went1 = 0, went2 = 0, at1 = 0.4, at2 = 0.4;
    const isPlayer = (x, y) => flags.data[4 * (Math.round(y) * W + Math.round(x))] > 0;

    let last = performance.now(), t = 0, flame = 0.4, glare = 0.4, flutter = 0;
    // Fold splits the flames and turns them from orange to violet. The Tones fader is how big they are.
    function flameAt(x, y, k, fold, big) {
      const tall = (0.42 + 0.78 * flame + 0.05 * Math.sin(t * 13 + 2 * k)) * (0.45 + 1.1 * big) * (1 + 0.7 * flare[k]), wide = (0.72 + 0.34 * flame) * (0.7 + 0.5 * big);
      for (const [w, h, warm, cold, sway] of [[6.2, 21, [0.8, 0.2, 0.05], [0.3, 0.12, 0.85], 2.2], [4.7, 16, [1, 0.46, 0.08], [0.55, 0.25, 1], 1.6], [3.2, 11, [1, 0.78, 0.25], [0.78, 0.42, 1], 1], [1.8, 6, [1, 0.97, 0.78], [0.95, 0.8, 1], 0.4]]) {
        const high = h * tall, c = blend(warm, cold, fold);
        for (let Y = Math.floor(y - 1 - high); Y <= y + 1; Y++) {
          const up = (y - 1 - Y) / high; if (up <= -0.1 || up >= 1) continue;
          const half = w * wide * Math.sqrt(unit(up + 0.12)) * Math.min(1, 1 - up) ** 0.8 * 1.75, mid = x + sway * Math.sin(up * 4.2 + x - t * 7 + 1.3 * k) * up, fork = fold * 4.5 * up;
          for (const side of fork > 1 && up < 0.72 && w > 4 ? [-1, 0, 1] : [0]) { const m = mid + side * fork, thin = side ? half * 0.5 * (1 - up / 0.72) : half * (1 - 0.2 * fold); for (let X = Math.ceil(m - thin); X <= m + thin; X++) put(X, Y, ...c); }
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

    onHit = force => { waves.push({ far: 24, force: 0.4 + 0.6 * force }); };
    function frame() {
      requestAnimationFrame(frame);
      try { draw(); } catch (error) { words.textContent = `The dungeon tripped: ${error.message}`; }
    }
    function draw() {
      const time = performance.now(), dt = Math.min(0.1, (time - last) / 1000); last = time; t += dt;
      const ease = s => 1 - Math.exp(-dt / s), heard = time - sine.at < 1500;

      // Torches: tall when the two tones are together, low when they cancel. Quick beating shows in the flame more than in
      // the room's light, so the whole picture never flashes.
      const e1 = ease(0.05), live = k => { at[k].forEach((v, i) => { at[k][i] += ((heard ? heardNow[k][i] : k === "overtones" ? -90 : k === "places" ? v : 0) - v) * e1; }); };
      ["places", "sources", "columns", "overtones", "open"].forEach(live);
      const p = name => at.places[T[name]], src = at.sources, level = heard ? unit((heardNow.now[4] + 1.15) / 1.9) : 0.1;
      at.loud += (level - at.loud) * ease(0.18);
      const ringing = heard ? unit(Math.sqrt(heardNow.wave.reduce((a, v) => a + v * v, 0) / 60) * 1.3) : 0, damp = p("damp"), fold = unit(p("fold") * 1.15), kind = Math.round(p("room") * 6), airy = p("space");
      for (let k = 0; k < 3; k++) { tint[k] += (mix(1, ROOMS[kind][k], 0.1 + 0.4 * airy) - tint[k]) * ease(0.5); }
      shake *= Math.exp(-dt / 0.12); step = (step + dt) % 1000;
      const swell = heard ? 0.5 + 0.5 * sine.beat : 0.3;
      flame += (swell - flame) * ease(0.02);
      flutter += ((Math.random() - 0.5) * 0.12 - flutter) * ease(0.05);
      glare += ((0.14 + 0.62 * swell) * (0.6 + 0.8 * p("tones")) * (1 - 0.6 * damp) - glare) * ease(0.09);
      const g1 = Math.max(0, glare + flutter), g2 = Math.max(0, glare - flutter * 0.7), a = torch[0], b = torch[1];
      const fire = blend([1, 1, 1], [0.95, 0.72, 1.7], fold), open = 0.4 + 0.3 * at.loud, near = candles * (0.45 + 0.9 * p("ring"));
      for (let i = 0; i < 3 * dots; i += 3) for (let k = 0; k < 3; k++) { const j = i + k; sum[j] = room[j] * open * tint[k] + (a[j] * g1 + b[j] * g2) * fire[k] + candle[j] * near; }

      // What has changed in each note, against the last few seconds.
      const top = Math.max(...at.overtones);
      for (let k = 0; k < 45; k++) { const loud = Math.max(unit((at.overtones[k] - top + 26) / 26) ** 1.5 * unit((top + 70) / 40), 0.55 * unit((at.overtones[k] + 62) / 40) * (k > 14 ? 1 : 0)) * unit(at.open[k]); rise[k] = Math.max(0, loud - usual[k]); usual[k] += (loud - usual[k]) * ease(2.6); }
      // Only the strongest few notes light anything, on the floor and on the walls apart, so it is always some stones and never all.
      for (const [from, to] of [[0, 13], [13, 45]]) {
        let most = 0.12; for (let k = from; k < to; k++) { say4[k] = heard ? usual[k] * (k < 13 ? 0.5 : 0.06) + 2.4 * Math.max(0, rise[k] - 0.05) : 0; most = Math.max(most, say4[k]); }
        for (let k = from; k < to; k++) say4[k] = Math.max(0, say4[k] - 0.62 * most) / 0.38 * (k < 13 ? 0.62 : 0.8);
      }
      const linger = 0.16 + 1.5 * airy;   // Space: how long the room holds on to it
      for (let k = waves.length - 1; k >= 0; k--) { waves[k].far += 190 * dt; if (waves[k].far > 330) waves.splice(k, 1); }
      stones.forEach(one => {
        const want = say4[one.band];
        one.heat += (want - one.heat) * ease(want > one.heat ? 0.035 : linger); const fade = Math.exp(-dt / (linger + 0.12)); one.r *= fade; one.g *= fade; one.b *= fade;
        for (const w of waves) { const off = Math.abs(Math.hypot(one.x - 192, (one.y - 70) * 1.2) - w.far); if (off < 9 && one.n > 40) { const v = 0.75 * w.force * (1 - w.far / 340); one.r = Math.max(one.r, v); one.g = Math.max(one.g, 0.7 * v); one.b = Math.max(one.b, 0.28 * v); } }
      });
      for (let i = 0, j = 0; i < dots; i++, j += 3) { const id = stoneOf[i]; if (!id) continue; const one = stones[id], h = Math.min(0.9, one.heat); sum[j] += rock[j] * (h * one.c[0] + one.r) * 1.25; sum[j + 1] += rock[j + 1] * (h * one.c[1] + one.g) * 1.25; sum[j + 2] += rock[j + 2] * (h * one.c[2] + one.b) * 1.25; }
      { const cool = Math.exp(-dt / (0.10 + 1.3 * airy)); for (let i = 0; i < 3 * W * 122; i++) if (warm[i] > 0.004) { sum[i] += warm[i]; warm[i] *= cool; } for (const line of hot) for (let i = 0; i < 480; i++) line[i] *= cool; for (let k = 0; k < 9; k++) flare[k] *= Math.exp(-dt / (0.3 + 0.5 * airy)); }

      // The wall. Strain, while the tube rings hard, opens crack after crack, until it falls. It stays down.
      const strain = p("strain"), push = Math.max(0, strain - 0.42) / 0.58 * ringing, [wx, wy, ww, wh] = data.wallBox;
      if (!wall.down) wall.harm += dt * push / 12;
      const behind = 0.65 + 0.9 * ringing;
      if (wall.harm < 1) {
        const seep = 0.10 + 0.5 * push + 0.9 * flare[3] + 0.35 * wall.harm * behind + 0.25 * Math.min(1, 3 * rise[8]); for (let i = 0; i < 3 * dots; i++) sum[i] += seam[i] * seep;
        for (const [i, when] of cracks) { const gone = unit((wall.harm - when * 0.92) * 14); if (gone) { sum[i] *= 1 - 0.9 * gone; sum[i + 1] = sum[i + 1] * (1 - 0.9 * gone) + gone * (0.05 + 0.5 * wall.harm * behind); sum[i + 2] = sum[i + 2] * (1 - 0.9 * gone) + gone * (0.06 + 0.58 * wall.harm * behind); } }
        if (push > 0.05) { shake = Math.max(shake, 0.75 * push * (0.4 + wall.harm)); if (Math.random() < dt * (2 + 26 * push * wall.harm)) bits.push({ x: 292 + 50 * Math.random(), y: 40 + 50 * Math.random(), vx: 8 * (Math.random() - 0.5), vy: 0, floor: 124 + 14 * Math.random(), r: 0.3, g: 0.32, b: 0.4, life: 1.6, heavy: 1 }); }
      } else {
        if (!wall.down) { shake = 4; for (let k = 0; k < 150; k++) bits.push({ x: 296 + 42 * Math.random(), y: 44 + 74 * Math.random(), vx: 90 * (Math.random() - 0.62), vy: -50 * Math.random(), floor: 124 + 34 * Math.random(), r: 0.3 + 0.2 * Math.random(), g: 0.36 + 0.2 * Math.random(), b: 0.45 + 0.2 * Math.random(), life: 1.5 + 2 * Math.random(), heavy: 1, big: Math.random() < 0.35 }); beast.wake = Math.max(beast.wake, 1.1); beast.since = 0; }
        wall.down += dt;
        const down = unit(wall.down / 0.35), pulse = 0.5 + 0.45 * ringing + 0.5 * flare[3], flash = Math.exp(-wall.down / 0.5);
        for (let y = 0; y < wh; y++) for (let x = 0; x < ww; x++) {
          if (y / wh > 1.3 * down) continue;
          const i = 3 * ((y + wy) * W + x + wx), j = 3 * (y * ww + x), k = j + 3 * wh * ww, l = k + 3 * wh * ww;
          const near = unit(Math.min(x / 22, (wh - 1 - y) / 16)); for (let c = 0; c < 3; c++) sum[i + c] = mix(sum[i + c], fallen[j + c] * mix(open, pulse, unit(near * 1.2 - 0.2)) * mix(1, tint[c], 0.6) + (fallen[k + c] * g1 + fallen[l + c] * g2) * fire[c], near);
        }
        glow(318, 86, 30, [0.2, 0.75, 0.85], 0.03 * pulse + 1.2 * flash);
      }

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
      bell.shine += (Math.min(1, ring + 0.45 * flare[2]) - bell.shine) * ease(0.15);
      const pose = Math.max(0, Math.min(20, Math.round(bell.angle) + 10)), more = 1 + 1.15 * bell.shine;
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const i = 3 * ((y + by) * W + x + bx); if (!flags.data[4 * (i / 3) + 1]) continue;
        const from = pose * bw + x, j = 3 * (y * sheet + from), k = j + 3 * bh * sheet, l = k + 3 * bh * sheet, m = bellMask.data[4 * (y * sheet + from)] ? more : 1, gold = m > 1 ? 0.10 * bell.shine : 0;
        for (let c = 0; c < 3; c++) sum[i + c] = (bells[j + c] * open * tint[c] + (bells[k + c] * g1 + bells[l + c] * g2) * fire[c]) * m;
        if (gold) { sum[i] += gold; sum[i + 1] += 0.62 * gold; sum[i + 2] += 0.2 * gold; }
      }

      // The runes: the step it is on, the two before it fading, and gold for one that has just been rewritten.
      // They burn bright only while the grid is using them.
      const used = [0, 1, 2, 3].reduce((a, k) => a + (Math.round((controls[`col${k + 1}_source`] ?? 0) * 6) === 4 ? [1, 2, 3, 4, 5].reduce((b, n) => b + (controls[`col${k + 1}_row${n}`] ?? 0), 0) : 0), 0) * p("coupling");
      inUse += (Math.min(1, 0.42 + 3 * used) - inUse) * ease(0.3);
      runes.forEach((r, k) => {
        const back = (lit - k + 8) % 8, want = inUse * (sine.taken === null ? 0.2 : back === 0 ? 1.2 : back === 1 ? 0.72 : back === 2 ? 0.45 : 0.15);
        r.glow += (want - r.glow) * ease(want > r.glow ? 0.02 : 0.12); r.new *= Math.exp(-dt / 0.9);
        const [x, y] = data.runes[k], n = Math.min(1, r.new * 1.4), much = Math.max(0, r.glow - 0.3) + 0.5 * n, { at, much: of } = glows[k];
        if (much > 0.01) for (let i = 0; i < at.length; i++) { const j = at[i], mid = of[3 * i + 1]; sum[j] += much * (of[3 * i] * (1 - n) + mid * n); sum[j + 1] += much * mid * (1 - 0.35 * n); sum[j + 2] += much * of[3 * i + 2] * (1 - 0.85 * n); }
        // With Hold down, nothing written there is safe, and they tremble.
        const loose = heard ? Math.max(0, 1 - p("hold") * 1.25) : 0, shiver = [Math.sin(t * 31 + k * 9) * loose * 1.1, Math.cos(t * 27 + k * 5) * loose * 1.1];
        const red = (r.glow > 1 ? 0.5 : 0) + 0.12 * r.glow, v = r.glow;
        for (const [dx, dy] of glyphs[r.level]) put(Math.round(x + shiver[0]) + dx, Math.round(y + shiver[1]) + dy, red * (1 - n) + 1.5 * n, (0.8 * v + (v > 1 ? 0.25 : 0)) * (1 - n) + 0.95 * n, (0.72 * v + (v > 1 ? 0.3 : 0)) * (1 - n) + 0.25 * n);
      });

      // The horned one. Strikes wake him; left in peace for a while he goes back to sleep.
      beast.since += dt; if (beast.since > 3) beast.wake = Math.max(0, beast.wake - dt / 14);
      const soft = (v, lo, hi) => { const u = unit((v - lo) / (hi - lo)); return u * u * (3 - 2 * u); };
      beast.eyes += (soft(beast.wake, 0.15, 0.4) - beast.eyes) * ease(0.15); beast.up += (soft(beast.wake, 0.4, 0.85) - beast.up) * ease(0.7); beast.out += (soft(beast.wake, 0.95, 1.35) - beast.out) * ease(0.8);
      beast.look += ((beast.since < 2.5 ? 1.6 : 3 * p("place") - 1.2) - beast.look) * ease(0.25);
      {
        const bw = beastPic.width, bh = beastPic.height / 2, breath = 0.8 * Math.sin(t * mix(1.1, 2.6, beast.up)), left = Math.round(31 + 13 * beast.out + 1.2 * src[3] * beast.up), top = Math.round(75 - 25 * beast.up + 3 * beast.out + breath), lit = mix(0.12, 0.8, beast.out) * (0.4 + 0.6 * beast.up), cool = mix(0.5, 1.1, beast.up);
        for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
          if (!beastMask.data[4 * (y * bw + x)]) continue;
          const X = left + x, Y = top + y, inside = Math.abs(X - 62) < 25 && (Y > 82 || Math.hypot(X - 62, Y - 82) < 25) && Y < 122;
          if (Y > 130 || !(inside || (beast.out > 0.25 && X > 62 - 60 * (beast.out - 0.25) && Y > 40))) continue;
          const i = 3 * (Y * W + X), j = 3 * (y * bw + x), k = j + 3 * bh * bw; for (let c = 0; c < 3; c++) sum[i + c] = fur[j + c] * cool * tint[c] + fur[k + c] * lit * g1 * fire[c];
        }
        const ex = left + 31, ey = top + 23, hot = 1 + 1.6 * bell.shine, blink = Math.sin(t * 0.9) > 0.995 ? 0 : 1;
        if (beast.eyes * blink > 0.12) for (const side of [-1, 1]) { for (let x = -2; x <= 1; x++) for (let y = 0; y < (beast.eyes > 0.6 ? 2 : 1); y++) put(ex + side * 5.5 + x + 0.5 * beast.look, ey + y, 1.1 * hot * beast.eyes, (x === 0 ? 0.95 : 0.55) * hot * beast.eyes, 0.1 * hot); glow(ex + side * 5.5, ey, 3.5, [1, 0.5, 0.08], 0.08 * hot * beast.eyes); }
      }
      flameAt(118, 74, 0, fold, p("tones")); flameAt(266, 74, 1, fold, p("tones"));

      const strain2 = strain, ends = Math.round(heardNow.now[2]), waveAt = u => { const x = unit(u) * 59, i = Math.min(58, Math.floor(x)); return Math.tanh(1.3 * mix(heardNow.wave[i], heardNow.wave[i + 1], x - i)) * (heard ? 1 : 0) * (1 - 0.7 * damp); };

      // The circle: it chimes as the pitch comes into step with the tube, then dies down. Moving Pitch or Interval lights
      // the part of it they are at.
      const [hz, metres] = heardNow.now, own = 343 / (2 * metres), odd = ends === 1 ? 0.5 : 0, mode = Math.max(1, Math.round(hz / own + odd)), cents = Math.abs(1200 * Math.log2(hz / (own * (mode - odd)))), step1 = heard ? Math.exp(-((cents / 45) ** 2)) : 0;
      inStep += (step1 - inStep) * ease(0.12); chime = Math.max(chime * Math.exp(-dt / 1.6), Math.min(1, 9 * Math.max(0, inStep - inWas))); inWas += (inStep - inWas) * ease(0.35);
      went1 = Math.min(1, went1 * Math.exp(-dt / 0.6) + 5 * Math.abs(p("pitch") - at1)); at1 = p("pitch"); went2 = Math.min(1, went2 * Math.exp(-dt / 0.6) + 5 * Math.abs(p("interval") - at2)); at2 = p("interval");
      const first = -2.6 + 5.6 * p("pitch"), third = first + 0.5 + 2.2 * p("interval"), gap = (x, y) => Math.abs(((x - y) % 6.2832 + 9.4248) % 6.2832 - 3.1416), all = 0.10 * inStep + 0.85 * chime;
      for (const [i, a] of circle) { const one = went1 * Math.exp(-((gap(a, first) / 0.22) ** 2)), two = went2 * Math.exp(-((gap(a, third) / 0.18) ** 2)); sum[i] += 0.95 * all + 1.1 * one + 0.3 * two; sum[i + 1] += 0.6 * all + 0.6 * one + 0.7 * two; sum[i + 2] += 0.16 * all + 0.15 * one + 0.9 * two; }

      // The grid. Each time a column moves far enough it sends a signal along each row it is turned up in: down its cable,
      // through the mortar, to what it moves. So Memory sends one a step, the beating two a swell, and Drift now and then.
      const get = id => controls[id] ?? 0, coupling = p("coupling"), column = [0, 1, 2, 3].map(k => Math.round(get(`col${k + 1}_source`) * 6)), row = [0, 1, 2, 3, 4].map(k => Math.round(get(`row${k + 1}_target`) * 19));
      for (let k = 0; k < 4; k++) {
        moved4[k] += Math.abs(at.columns[k] - was4[k]); was4[k] = at.columns[k]; if (moved4[k] < 0.7) continue; moved4[k] = 0;
        for (let n = 0; n < 5; n++) { const power = get(`col${k + 1}_row${n + 1}`) * coupling; if (power > 0.02 && signals.length < 40) signals.push({ k, end: ENDOF[row[n]], c: COLOURS[column[k]], power: Math.min(1, 0.3 + 1.6 * power), at: 0 }); }
      }
      for (let k = signals.length - 1; k >= 0; k--) {
        const one = signals[k], way = data.ways[one.k][one.end], from = one.at, line = hot[one.k]; one.at += 230 * dt;
        for (let i = Math.floor(from); i < one.at; i++) {
          if (i < 160) { for (let c = 0; c < 3; c++) line[3 * i + c] = Math.max(line[3 * i + c], 1.3 * one.c[c] * one.power); continue; }
          const at = way[i - 160]; if (at === undefined) break;
          for (let c = 0; c < 3; c++) warm[3 * at + c] = Math.max(warm[3 * at + c], 1.15 * one.c[c] * one.power);
        }
        if (one.at < 160 + way.length) continue;
        signals.splice(k, 1); flare[one.end] = Math.max(flare[one.end], one.power);
        const [ex, ey] = ENDS[one.end]; for (const near of stones) if (near && near.n > 40) { const d = Math.hypot(near.x - ex, near.y - ey); if (d < 34) { const v = 0.7 * one.power * (1 - d / 40); near.r = Math.max(near.r, v * one.c[0]); near.g = Math.max(near.g, v * one.c[1]); near.b = Math.max(near.b, v * one.c[2]); } }
      }
      // The cables hang like strings, and the wave in the tube is what they shake with: the one to the crack most of all.
      CABLES.forEach((line, k) => {
        const sends = [1, 2, 3, 4, 5].reduce((a, n) => a + get(`col${k + 1}_row${n}`), 0) * coupling, much = (k === 3 ? 2.4 + 2.6 * strain2 : 1 + 2.4 * Math.min(1, 1.5 * sends)) * p("tube"), lamp = 0.5 * open + 0.5 * g2, c = ROPE[k], h = hot[k]; let lastX = 0, lastY = 0;
        line.forEach(([x, y], i) => {
          const u = i / 159, [ax, ay] = line[Math.max(0, i - 1)], [bx3, by3] = line[Math.min(159, i + 1)], long = Math.hypot(bx3 - ax, by3 - ay) || 1, off = much * waveAt(u) * Math.sin(Math.PI * u) ** 0.6, X = Math.round(x - (by3 - ay) / long * off), Y = Math.round(y + (bx3 - ax) / long * off);
          const dot = (X, Y) => { const at = Y * W + X; if (X < 30 || X > 353 || before[at] || flags.data[4 * at]) return; const j = 3 * at; for (let q = 0; q < 3; q++) sum[j + q] = c[q] * lamp * 0.62 + h[3 * i + q]; const under = j + 3 * W; if (!before[at + W]) for (let q = 0; q < 3; q++) sum[under + q] = sum[under + q] * 0.45 + 0.35 * h[3 * i + q]; };
          if (i && Math.abs(X - lastX) + Math.abs(Y - lastY) > 2) dot(Math.round((X + lastX) / 2), Math.round((Y + lastY) / 2)); dot(X, Y); lastX = X; lastY = Y;
        });
      });

      // The desk: the green eye is Drift, the needle the output, the bars the four columns and Coupling.
      for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) if (x * x + y * y < 12) { const a = Math.abs(Math.atan2(y, x)), shut = a < (0.15 + 1.3 * (0.5 - 0.5 * src[3])); put(146 + x, 149 + y, shut ? 0.02 : 0.16, shut ? 0.1 : 0.72, shut ? 0.05 : 0.32); }
      for (let y = 146; y < 153; y++) for (let x = 153; x < 165; x++) put(x, y, 0.42, 0.33, 0.18);
      { const a = -0.95 + 1.9 * at.loud; for (let k = 0; k < 7; k++) put(Math.round(158.5 + k * Math.sin(a)), Math.round(152 - k * Math.cos(a)), 0.4, 0.02, 0.01); }
      for (let k = 0; k < 5; k++) { const v = k < 4 ? 0.5 + 0.5 * at.columns[k] : coupling, high = Math.round(7 * unit(v)), c = k < 4 ? COLOURS[column[k]] : [1, 0.4, 0.1]; for (let y = 0; y < 7; y++) for (let x = 0; x < 2; x++) put(222 + 5 * k + x, 152 - y, ...(y < high ? c : [0.02, 0.015, 0.02])); }

      // Candles: Ring is how tall they burn. Damp snuffs them, and they catch again after.
      candles += ((damp > 0.5 || !heard ? 0 : 1) - candles) * ease(damp > 0.5 ? 0.04 : 0.5);
      for (const [x, y] of [[112, 192], [118, 198], [107, 200], [272, 194], [278, 200]]) { const high = candles * (1.5 + 8 * p("ring")) * (0.88 + 0.16 * Math.sin(t * 11 + x)); for (let k = 0; k < high; k++) { const u = k / high, sway = Math.round(Math.sin(t * 5 + x - k * 0.5) * u * 1.3); put(x + sway, y - k - 1, 1.1, mix(0.95, 0.4, u), mix(0.6, 0.06, u)); if (u < 0.4 && high > 4) { put(x + 1, y - k - 1, 1, 0.55, 0.1); put(x - 1, y - k - 1, 1, 0.55, 0.1); } } if (candles > 0.2) glow(x, y - high * 0.5, 4, [1, 0.5, 0.12], 0.1 * candles); }

      // The skull: a voice coming in lifts it off the floor and talks through it. Its eyes go violet for hiss, amber for vowels.
      talk += (Math.min(1, Math.max(0, src[5]) * 1.4) - talk) * ease(src[5] > talk ? 0.03 : 0.12); lift += ((talk > 0.06 ? 1 : 0) - lift) * ease(talk > 0.06 ? 0.4 : 1.4);
      { const X = 63, Y = Math.round(133 - 15 * lift * (0.75 + 0.25 * p("input")) - 1.6 * lift * Math.sin(t * 2.4)), jaw = Math.round(3.4 * talk), c = blend([1, 0.6, 0.12], [0.7, 0.4, 1], unit(0.5 + 0.7 * src[6])), bone = 0.2 * open + 0.34 * g1 + 0.35 * lift; skullAt[0] = X + 4; skullAt[1] = Y + 3;
        SKULL.forEach((line, y) => [...line].forEach((ch, x) => { const k = bone * (0.65 + 0.09 * x - 0.03 * y); if (ch === "#") put(X + x, Y + y, 0.95 * k, 0.85 * k, 0.66 * k); else if (y > 1 && y < 5 && x > 0 && x < 8) put(X + x, Y + y, c[0] * 1.6 * talk + 0.01, c[1] * 1.6 * talk + 0.01, c[2] * 1.6 * talk + 0.015); }));
        for (let k = 0; k < jaw; k++) for (let x = 1; x < 8; x++) put(X + x, Y + 7 + k, 0.03 + c[0] * 0.5 * talk, 0.01 + c[1] * 0.3 * talk, 0.02 + c[2] * 0.3 * talk);
        JAW.forEach((line, y) => [...line].forEach((ch, x) => { if (ch === "#") put(X + x, Y + 7 + jaw + y, 0.8 * bone, 0.7 * bone, 0.54 * bone); }));
        if (talk > 0.05) glow(X + 4, Y + 4, 5, c, 0.16 * talk); }

      // Stones and dust.
      for (let k = bits.length - 1; k >= 0; k--) { const m = bits[k]; m.life -= dt; if (m.life < 0) { bits.splice(k, 1); continue; } m.vy += 260 * dt * m.heavy; m.x += m.vx * dt; m.y += m.vy * dt; if (m.y > m.floor) { m.y = m.floor; m.vy *= -0.32; m.vx *= 0.6; } if (hidden(m.x, m.y)) continue; const v = 0.5 + 0.5 * g2; put(m.x, m.y, m.r * v, m.g * v, m.b * v); if (m.big) { put(m.x + 1, m.y, m.r * v * 0.7, m.g * v * 0.7, m.b * v * 0.7); put(m.x, m.y - 1, m.r * v * 1.3, m.g * v * 1.3, m.b * v * 1.3); put(m.x + 1, m.y - 1, m.r * v, m.g * v, m.b * v); } }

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

      const sx = Math.round((Math.random() - 0.5) * 2 * Math.min(3, shake)), sy = Math.round((Math.random() - 0.5) * 2 * Math.min(3, shake));
      for (let i = 0, y = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
        const d = dither[(y & 3) * 4 + (x & 3)], j = 3 * (Math.max(0, Math.min(H - 1, y + sy)) * W + Math.max(0, Math.min(W - 1, x + sx)));
        const r = Math.min(63, Math.max(0, seen[Math.min(4096, sum[j] * 1024) | 0] + d | 0)), gr = Math.min(63, Math.max(0, seen[Math.min(4096, sum[j + 1] * 1024) | 0] + d | 0)), bl = Math.min(63, Math.max(0, seen[Math.min(4096, sum[j + 2] * 1024) | 0] + d | 0));
        out[i] = colour[r << 12 | gr << 6 | bl];
      }
      g.putImageData(picture, 0, 0);
      const say = heard ? (older ? "This Sine is the earlier build. Build it again and the rest of the room wakes up" : "") : time - sine.linked < 1500 ? "Sine of Our Times is there, but its sound isn't running" : "Waiting for Sine of Our Times. Load it in Logic or Bitwig";
      if (words.textContent !== say) words.textContent = say;
    }
    dungeon.look = { signals, stones, sine, bell, runes, hands, beast, wall, at, get lit() { return lit; }, get flame() { return flame; } };
    requestAnimationFrame(frame);
  });
  return { told, moved };
}
