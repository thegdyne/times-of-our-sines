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
    // ===== THE CAST =====
    // Everything alive in the room. Each has one part of the synth that brings it out, and they all feel the tension.
    const SPRITES = {
      rat: ["...........o.|....gggg.ggo.|..gggggggggkg|.gggggggggggp|t.gggGGGGgg..|t.g.g...g.g..", "...........o.|....gggg.ggo.|..gggggggggkg|tgggggggggggp|.t.ggGGGGgg..|..g..g.g..g..", ".............|.....ggg.goo.|...ggggggggo.|..ggggggggkg.|ttgggGGGggpg.|...ggg..gg..."],
      bat: ["b...........b|bb...b.b...bb|bbb..bbb..bbb|.bbbbkbkbbbb.|..B.bbbbb.B..|......b......", ".............|.....b.b.....|BbbB.bbb.BbbB|bbbbbkbkbbbbb|b.b.bbbbb.b.b|......b......", ".....b.b.....|....bbbbb....|..bbbkbkbbb..|.bbbbbbbbbbb.|bB..b.b.b..Bb|b...........b"],
      roost: ["..b..|.bBb.|bbBbb|bbBbb|bbbbb|.bkb.|.b.b."],
      mouse: ["..........hh|.........hhH|.pp.....hhH.|pppmmm.hH...|.ppmmmmh....|..mmkmm.....|..mmmmmn....|..rrrrr.....|..mwwwm.....|..mwwwm.....|..mmmmm.....|..m...m.....", "..........hh|.........hhH|.pp.....hhH.|pppmmm.hH...|.ppmmmmh....|..mmkmm.....|..mmmmmn....|..rrrrr.....|..mwwwm.....|..mwwwm.....|..mmmmm.....|...m.m......"],
      drum: ["c.......c|cc.....cc|.crrrrrc.|..rkrkr..|..rrwrr..|s..rrr..s|.srrrrrs.|..ddddd..|..DDDDD..|..DDDDD..|..ddddd..|..r...r..", "c.......c|cc.s.s.cc|.crsrsrc.|..rkrkr..|..rrwrr..|...rrr...|..rrrrr..|..ddddd..|..DDDDD..|..DDDDD..|..ddddd..|..r...r..", ".........|.........|c.......c|cc.....cc|.crrrrrc.|..rrrrr..|..rrrrr..|.rrrrrrr.|..ddddd..|..DDDDD..|..ddddd..|..r...r.."],
      imp: ["c.....c...|cc...cc...|.crrrc....|.rkrkr....|.rrwrr....|..rrr.....|.rrrrrsss.|.rrrr.....|..rrr.....|..r.r.....|.rr.rr....", "..........|c.....c...|cc...cc...|.crrrc....|.rkrkr....|.rrwrr....|..rrr.....|.rrrrr....|.rrrrsss..|..r.r.....|.rr.rr...."],
      toad: ["..tt....tt...|.tkyt..tkyt..|.tttttttttt..|tttttttttttt.|tTttttttttTt.|TttwwwwwwttT.|tTtttttttttT.|.TT..tTt..TT.", ".............|..tt....tt...|.tttt..tttt..|.tttttttttt..|tTttttttttTt.|TttwwwwwwttT.|tTtttttttttT.|.TT..tTt..TT."],
      spider: ["l..l.l..l|.l.lsl.l.|..lsssl..|.l.sks.l.|l..l.l..l", ".l.l.l.l.|l..lsl..l|.llsssll.|...sks...|.l.l.l.l."]
    };
    const cut = Object.fromEntries(Object.entries(SPRITES).map(([name, frames]) => [name, frames.map(f => { const rows = f.split("|"), dots = []; rows.forEach((line, y) => [...line].forEach((ch, x) => { if (ch !== ".") dots.push([x, y, ch]); })); return { dots, w: rows[0].length, h: rows.length }; })]));
    const SKINS = { g: [0.50, 0.41, 0.38], G: [0.72, 0.62, 0.55], o: [0.62, 0.36, 0.34], p: [0.9, 0.5, 0.5], t: [0.33, 0.45, 0.16], T: [0.2, 0.28, 0.1], b: [0.40, 0.29, 0.46], B: [0.62, 0.34, 0.46], m: [0.66, 0.56, 0.46], w: [0.92, 0.86, 0.7], n: [0.95, 0.5, 0.5], h: [0.95, 0.68, 0.22], H: [0.55, 0.36, 0.1], c: [0.9, 0.82, 0.62], d: [0.8, 0.72, 0.5], D: [0.62, 0.2, 0.12], s: [0.85, 0.65, 0.4], l: [0.26, 0.2, 0.24], y: [1, 0.8, 0.1] };
    const FOLK = [[0.75, 0.2, 0.14], [0.8, 0.42, 0.12], [0.75, 0.62, 0.14], [0.35, 0.6, 0.2], [0.16, 0.58, 0.5], [0.22, 0.4, 0.78], [0.5, 0.3, 0.78], [0.8, 0.28, 0.55]];
    let shine1 = 0.5, shine2 = 0.5, flameTint = [1, 1, 1], dim = 0.5;
    // The light where something stands: the room's own, and what reaches it from each torch.
    const lampAt = (x, y) => { const a = 1.9 * shine1 / (1 + ((x - 118) ** 2 + (1.1 * (y - 70)) ** 2) / 3200), b = 1.9 * shine2 / (1 + ((x - 266) ** 2 + (1.1 * (y - 70)) ** 2) / 3200), v = a + b; return [0.62 * dim + v * flameTint[0], 0.58 * dim + 0.72 * v * flameTint[1], 0.70 * dim + 0.42 * v * flameTint[2]]; };
    // One dot of something that stands at foot: behind the desk and the player if it is further back than they are.
    const paint = (x, y, foot, r, gr, b) => { x = Math.round(x); y = Math.round(y); if (x < 31 || x > 352 || y < 0 || y >= H) return; const i = y * W + x; if (foot < 190 && (before[i] || flags.data[4 * i])) return; sum[3 * i] = r; sum[3 * i + 1] = gr; sum[3 * i + 2] = b; };
    const shade = (x, y, w, foot = y) => { for (let X = -w; X <= w; X++) for (let Y = -1; Y <= 1; Y++) if ((X / w) ** 2 + (Y / 1.6) ** 2 < 1) { const i = (Math.round(y) + Y) * W + Math.round(x) + X; if (i < 0 || i >= dots || (foot < 190 && (before[i] || flags.data[4 * i]))) continue; for (let c = 0; c < 3; c++) sum[3 * i + c] *= 0.5; } };
    function stamp(name, frame, x, foot, { flip = false, eyes = [1, 0.75, 0.2], skin = null, squash = 1, hang = false, ground = true, height = 0, dark = 1 } = {}) {
      const s = cut[name][frame], lamp = lampAt(x, foot).map(v => v * dark), top = hang ? foot : foot - (s.h - 1) * squash - height; if (ground && height < 14) shade(x, foot, Math.max(2, Math.round(s.w * 0.4 - height * 0.15)));
      if (s.dots.length > 12) { const on = new Set(s.dots.map(([x, y]) => x + 32 * y)); for (const [dx, dy] of s.dots) for (const [a, b] of [[1, 0], [-1, 0], [0, -1]]) if (!on.has(dx + a + 32 * (dy + b))) paint(x + (flip ? -1 : 1) * (dx + a - (s.w - 1) / 2), top + (dy + b) * squash, foot, 0.022, 0.018, 0.03); }
      for (const [dx, dy, ch] of s.dots) { const X = x + (flip ? -1 : 1) * (dx - (s.w - 1) / 2), Y = top + dy * squash; if (ch === "k") { paint(X, Y, foot, ...eyes); continue; } const c = ch === "r" && skin ? skin : SKINS[ch] ?? [0.7, 0.2, 0.15], edge = 1.12 - 0.05 * dy; paint(X, Y, foot, c[0] * lamp[0] * edge, c[1] * lamp[1] * edge, c[2] * lamp[2] * edge); }
    }
    const puff = (x, y, n, [r, gr, b], speed = 26) => { for (let k = 0; k < n; k++) { const a = Math.random() * 6.28; bits.push({ x, y, vx: Math.cos(a) * speed * Math.random(), vy: Math.sin(a) * speed * 0.7 * Math.random() - 8, floor: 214, r, g: gr, b, life: 0.35 + 0.5 * Math.random(), heavy: 0 }); } };
    const rand = (a, b) => a + (b - a) * Math.random(), toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);
    const HOLES = [[84, 125], [300, 128], [34, 158], [350, 164]];
    const mood = { now: 0, jolt: 0, startle: 0, hzWas: 82, high: 0, low: 0, relief: 0, was: 0 };
    const slimes = [], rats = [], bats = Array.from({ length: 11 }, (_, k) => ({ x: 40 + 0, y: 0, vx: 0, vy: 0, home: [[166, 37], [174, 37], [211, 37], [219, 37], [88, 13], [112, 13], [284, 14], [296, 14], [44, 14], [338, 14], [270, 13]][k], out: false, wing: Math.random() * 9 }));
    bats.forEach(b => { [b.x, b.y] = b.home; });
    const spirits = [0, 1].map(k => ({ x: 150 + 80 * k, y: 100, trail: [], vx: 0, a: 3.14 * k, snap: 0 })), worm = { x: 60, to: 320, arc: -1, rest: 2, deep: 0 }, mouse = { x: 150, step: 0 }, stoker = { t: 0 }, rings = [], couriers = [], folk = Array.from({ length: 8 }, () => ({ level: 0, hit: 9, swap: 9, hop: 0 })), moths = Array.from({ length: 9 }, () => ({ a: Math.random() * 6.28, r: rand(7, 17) })), lurkers = [[12, 60], [20, 128], [9, 176], [370, 52], [363, 120], [374, 160], [16, 96], [368, 90], [23, 40], [361, 188]].map(([x, y]) => ({ x, y, open: 0, blink: rand(1, 5) }));
    const toad = { ducked: 0, was: 0 }, watcher = { open: 0, x: 0, y: 0, blink: 3 }, arms = [0, 1, 2, 3, 4].map(k => ({ reach: 0, seed: k * 1.7 }));
    let ringWait = 0, courierTo = () => [192, 100];

    // The floor heaves where the worm is going. Done to the picture itself, so the very slabs rise.
    const slab = new Float32Array(3 * dots);
    function heave(cx, cy, wide, high) {
      if (high < 0.6) return; const y0 = Math.max(123, Math.floor(cy - 26)), y1 = Math.min(H, Math.ceil(cy + 34)), x0 = Math.max(28, Math.floor(cx - wide)), x1 = Math.min(355, Math.ceil(cx + wide));
      slab.set(sum.subarray(3 * y0 * W, 3 * y1 * W), 3 * y0 * W);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const u = (x - cx) / wide, bump = high * Math.max(0, 1 - u * u) ** 1.5, v = (y - (cy + 14 - bump * 0.4)) / 30, lift = bump * Math.max(0, y < cy - bump * 0.5 ? 1 - (cy - bump * 0.5 - y) / 14 : 1 - (y - cy + bump * 0.5) / 34); if (lift < 0.4) continue; const from = Math.min(H - 1, Math.round(y + lift)), i = 3 * (y * W + x), j = 3 * (from * W + x), light = 1 + 0.075 * lift * (y < cy ? 1 : -0.8) - 0.05 * lift * u; for (let c = 0; c < 3; c++) sum[i + c] = slab[j + c] * Math.max(0.25, light); }
    }

    function play(dt, S) {
      const { fold, strain, ringing, hz, interval, beatHz, place, length, ends, sift, airy, damp, drive, tones, tube, ring, wave } = S, still = damp > 0.5 ? 0 : 1, go = dt * still;
      // ---- how the room feels: Fold, Strain and a quick Beat wind it up, and a sudden change of pitch makes them all look ----
      const slide = Math.abs(Math.log2(hz / mood.hzWas)); mood.hzWas += (hz - mood.hzWas) * (1 - Math.exp(-dt / 0.35));
      mood.jolt = Math.max(mood.jolt * Math.exp(-dt / 0.9), Math.min(1, slide * 2.2)); mood.startle = Math.max(0, mood.startle - dt);
      const want = heard2 ? unit(0.62 * fold + 0.95 * Math.max(0, strain - 0.25) * (0.45 + 0.8 * ringing) + 0.28 * unit((beatHz - 2) / 8) + 0.3 * mood.jolt) : 0; mood.now += (want - mood.now) * (1 - Math.exp(-dt / (want > mood.now ? 1.6 : 3.5)));
      mood.was += (mood.now - mood.was) * (1 - Math.exp(-dt / 6)); mood.relief = Math.max(0, mood.was - mood.now - 0.08);
      const T2 = mood.now, hides = rank => sift > rank || !heard2; mood.low += (unit((98 - hz) / 55) - mood.low) * (1 - Math.exp(-dt / 0.6)); mood.high += (unit((hz - 135) / 190) - mood.high) * (1 - Math.exp(-dt / 0.5));
      if (T2 > 0.5) { beast.wake = Math.max(beast.wake, Math.min(1.6, (T2 - 0.35) * 3)); beast.since = 1; }

      // ---- Space: the dark at the edges fills with eyes ----
      lurkers.forEach((e, k) => { const on = heard2 && airy * 10 > k + 0.6; e.blink -= dt; if (e.blink < -0.13) e.blink = rand(1.2, 6); e.open += ((on && e.blink > 0 && !(mood.startle > 0.6) ? 1 : 0) - e.open) * (1 - Math.exp(-dt / 0.12)); if (e.open < 0.1) return; const look = Math.round(0.7 * Math.sin(t * 0.4 + k)), c = k % 3 ? [0.95, 0.62, 0.08] : [0.35, 0.95, 0.5]; for (const s of [-2, 2]) { put(e.x + s + look, e.y, c[0] * e.open, c[1] * e.open, c[2] * e.open); if (T2 > 0.45 || k % 2) put(e.x + s + look + Math.sign(s), e.y - 1, c[0] * e.open * 0.8, c[1] * e.open * 0.8, c[2] * e.open * 0.8); } });

      // ---- Pitch, low: the worm. It heaves the floor along, and when it is low enough it breaks through and dives again ----
      if (mood.low > 0.03) {
        if (worm.arc < 0) {
          worm.x += (worm.to > worm.x ? 1 : -1) * go * (16 + 46 * mood.low); const y = 176 + 13 * Math.sin(worm.x * 0.021); heave(worm.x, y, 26 + 22 * mood.low, 3 + 11 * mood.low); if (Math.random() < go * 16 * mood.low) bits.push({ x: worm.x + rand(-26, 26), y: y - 8 * mood.low, vx: rand(-9, 9), vy: rand(-34, -12), floor: y + 6, r: 0.42, g: 0.34, b: 0.28, life: 0.8, heavy: 1 });
          shake = Math.max(shake, 0.62 * mood.low); if (Math.abs(worm.to - worm.x) < 4) { worm.to = worm.x > 190 ? 52 : 334; } worm.rest -= go; if (mood.low > 0.42 && worm.rest < 0 && (worm.x < 128 || worm.x > 262)) { worm.arc = 0; worm.dir = worm.x < 190 ? (Math.random() < 0.5 ? 1 : -1) : (Math.random() < 0.5 ? 1 : -1); worm.y = y; shake = Math.max(shake, 1.8); puff(worm.x, y, 26, [0.45, 0.36, 0.28], 60); }
        } else {
          worm.arc += go * 0.62; const span = 58, x0 = worm.x - worm.dir * span / 2, y0 = worm.y; for (const x of [x0, x0 + worm.dir * span]) for (let a = -14; a <= 14; a++) for (let b = -5; b <= 5; b++) if ((a / 14) ** 2 + (b / 5) ** 2 < 1) paint(x + a, y0 + b, y0 - 5, 0.012, 0.008, 0.012);
          for (let k = 26; k >= 0; k--) { const u = worm.arc * 1.9 - k * 0.034; if (u < 0 || u > 1) continue; const x = x0 + worm.dir * span * u, y = y0 - 64 * Math.sin(Math.PI * u) * (0.7 + 0.4 * mood.low), r2 = k === 0 ? 10 : 10.8 - k * 0.14, lamp = lampAt(x, y), band = k % 3 === 0 ? 0.62 : 1; for (let a = -11; a <= 11; a++) for (let b = -11; b <= 11; b++) { const q = (a * a + b * b) / (r2 * r2); if (q > 1 || y + b > y0 + 2) continue; const l = (1.15 - 0.62 * q - 0.045 * b) * band; paint(x + a, y + b, y0, 0.66 * lamp[0] * l, 0.27 * lamp[1] * l, 0.31 * lamp[2] * l); } if (k === 0) { const fx = worm.dir * Math.cos(Math.PI * u) , fy = -Math.sin(Math.PI * (0.5 - u)); for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) if (a * a + b * b < 31) paint(x + 5 * fx + a, y - 5 * Math.cos(Math.PI * u) + b, y0, a * a + b * b > 19 && (a + b) % 3 === 0 ? 0.85 : 0.05, a * a + b * b > 19 && (a + b) % 3 === 0 ? 0.8 : 0.012, a * a + b * b > 19 && (a + b) % 3 === 0 ? 0.6 : 0.02); } }
          if (worm.arc > 1.06) { worm.arc = -1; worm.rest = rand(2.5, 6) * (1.6 - mood.low); worm.x += worm.dir * 22; }
        }
      }

      // ---- Pitch, high: the bats. They hang asleep under the beam until it rises ----
      bats.forEach((b, k) => {
        const fly = !hides(0.75) && (mood.high * 12 > k + 0.4 || mood.startle > 0.3 || (mood.jolt > 0.45 && k < 5)); if (fly && !b.out) { b.out = true; b.vx = rand(-40, 40); b.vy = 50; }
        if (!b.out) { const wake = mood.high > 0.05 || T2 > 0.5; stamp("roost", 0, b.home[0] + (wake ? Math.round(0.6 * Math.sin(t * 14 + k)) : 0), b.home[1], { hang: true, ground: false, dark: wake ? 0.75 : 0.42, eyes: wake ? [1, 0.7, 0.2] : [0.05, 0.03, 0.05] }); return; }
        const cx = fly ? 192 + 118 * Math.sin(t * 0.63 + k * 0.7) : b.home[0], cy = fly ? 60 + 34 * Math.sin(t * 0.91 + k * 1.3) - 16 * mood.high : b.home[1]; b.vx += (cx - b.x) * go * 5 + rand(-160, 160) * go; b.vy += (cy - b.y) * go * 6 + rand(-160, 160) * go; const drag = Math.exp(-go * 1.7); b.vx *= drag; b.vy *= drag; b.x += b.vx * go; b.y += b.vy * go; b.wing += go * (11 + 8 * mood.high);
        if (!fly && Math.hypot(b.x - b.home[0], b.y - b.home[1]) < 7) { b.out = false; [b.x, b.y] = b.home; return; } stamp("bat", [0, 1, 2, 1][Math.floor(b.wing) % 4], b.x, b.y, { flip: b.vx < 0, ground: false, eyes: [1, 0.55, 0.15] });
      });

      // ---- Drift: a spider on its thread, up and down the wall ----
      { const x = 98, y = 32 + 20 * S.drift; for (let Y = 12; Y < y; Y++) if (Y % 2) add(x, Y, 0.1, 0.1, 0.12); if (!hides(0.55)) stamp("spider", Math.floor(t * (2 + 6 * T2)) % 2, x, y + 5, { ground: false, eyes: [1, 0.2, 0.1] }); }

      // ---- the overtones: moths at the torches, more the brighter it is ----
      moths.forEach((m, k) => { if (hides(0.3) || S.bright * 11 < k) return; m.a += go * (3 + 5 * T2 + 0.3 * k); const at = S.voice > 0.08 ? skullAt : k % 2 ? [118, 62] : [266, 62], r2 = m.r * (1 + 0.5 * Math.sin(t * 3 + k)) * (1 + 2.5 * mood.startle), x = at[0] + r2 * Math.cos(m.a), y = at[1] + 0.7 * r2 * Math.sin(m.a * 1.3 + k), up = Math.sin(t * 38 + k) > 0; if (hidden(x, y)) return; put(x, y, 0.62, 0.5, 0.36); put(x - 1, y - (up ? 1 : 0), 0.5, 0.4, 0.3); put(x + 1, y - (up ? 1 : 0), 0.5, 0.4, 0.3); });

      // ---- Strain: something behind the wall. First an eye at the crack, then its arms; and once the wall is down, all of it ----
      { const down = wall.harm >= 1, press = unit((strain - 0.3) / 0.6) * (0.35 + 0.8 * ringing); watcher.blink -= dt; if (watcher.blink < -0.16) watcher.blink = rand(1.5, 5); watcher.open += ((heard2 && press > 0.06 && watcher.blink > 0 ? unit(0.3 + press * 1.3) : 0) - watcher.open) * (1 - Math.exp(-dt / 0.1));
        const lookX = mood.startle > 0.2 ? 192 : 192 + 90 * Math.sin(t * 0.5), big = down ? 12.5 : 7, ex = down ? 319 : 316, ey = down ? 76 : 82; watcher.x += ((lookX - ex) / 60 - watcher.x) * (1 - Math.exp(-dt / 0.15)); watcher.y += (0.8 - watcher.y) * 0.1;
        const drawArms = () => arms.forEach((a, n) => { const reach = heard2 ? (down ? 0.35 + 1.0 * press : Math.max(0, press - 0.3) * 1.1) : 0; a.reach += (reach * still - a.reach) * (1 - Math.exp(-dt / 0.5)); if (a.reach < 0.08) return; const from = down ? [300 + 9 * n, [112, 60, 116, 104, 74][n]] : [316 + [-5, 4, -3, 5, 0][n], [90, 74, 100, 88, 66][n]], way = [2.75, 3.5, 2.2, 1.0, 3.95][n], count = Math.round((down ? 40 : 26) * a.reach); let x = from[0], y = from[1], th; for (let i = 0; i < count; i++) { th = way + (0.15 + 0.034 * i) * Math.sin(t * (1.3 + 2.2 * T2) + a.seed - i * 0.17) + (n % 2 ? 0.012 : -0.012) * i; x += 2 * Math.cos(th); y += 2 * Math.sin(th); y = Math.min(y, 172); const r2 = (down ? 5.4 : 3.7) * (1 - i / count) ** 0.7 + 0.5, lamp = lampAt(x, y); for (let A = -5; A <= 5; A++) for (let B = -5; B <= 5; B++) { const q = (A * A + B * B) / (r2 * r2); if (q > 1) continue; const l = 1.1 - 0.7 * q - 0.05 * B; paint(x + A, y + B, y, (0.10 + 0.22 * lamp[0]) * l, (0.16 + 0.34 * lamp[1]) * l, (0.24 + 0.36 * lamp[2]) * l); } if (i % 3 === 1 && r2 > 1.6) paint(x - Math.sin(th) * r2 * 0.55, y + Math.cos(th) * r2 * 0.55, y, 0.66, 0.5, 0.6); } });
        if (watcher.open > 0.05) for (let a = -13; a <= 13; a++) for (let b = -13; b <= 13; b++) { const q = Math.hypot(a, b * 1.12) / big, lid = Math.abs(b) / big > watcher.open * Math.sqrt(Math.max(0, 1 - (a / big) ** 2 * 0.8)); if (q > 1) continue; if (lid) { if (down) paint(ex + a, ey + b, 100, 0.13, 0.11, 0.2); continue; } const px = a - watcher.x * big * 0.2, py = b, iris = Math.hypot(px, py) / big; if (Math.abs(px) < big * (0.10 + 0.13 * (1 - T2)) && Math.abs(py) < big * 0.62) paint(ex + a, ey + b, 100, 0.01, 0.01, 0.015); else if (iris < 0.62) paint(ex + a, ey + b, 100, 1.1 - 0.7 * iris, 0.62 - 0.6 * iris + 0.1 * Math.sin(Math.atan2(py, px) * 14), 0.06); else paint(ex + a, ey + b, 100, 0.72 * (1.25 - q * 0.7), 0.6 * (1.2 - q * 0.8), 0.45 * (1.2 - q * 0.8)); }
        if (watcher.open > 0.4) add(ex - 2 + watcher.x, ey - big * 0.3, 1.5, 1.5, 1.5); drawArms(); }

      // ---- Memory: eight drummers on the step under the bell, one for each step. They sleep until the grid uses it ----
      folk.forEach((f, k) => {
        f.hit += dt; f.swap += dt; const level = runes[k].level; if (level !== f.level) { f.level = level; f.swap = 0; puff(147 + 13 * k, 113, 12, [0.6, 0.55, 0.65], 24); } if (heard2 && k === lit && f.was !== lit) { f.hit = 0; f.hop = S.useMemory > 0.03 ? 2 + 0.75 * level : 0; } f.was = lit;
        const asleep = S.useMemory < 0.03 && T2 < 0.4, gone = hides(0.62) || f.swap < 0.12, y = 119, hop = Math.max(0, f.hop * Math.sin(Math.min(1, f.hit / 0.28) * Math.PI)) + 9 * Math.max(0, Math.sin(Math.min(1, (1 - mood.startle) * 3) * Math.PI)) * (mood.startle > 0.6 ? 1 : 0), x = 147 + 13 * k; if (gone) return;
        stamp("drum", asleep ? 2 : f.hit < 0.11 ? 0 : 1, x, y, { skin: FOLK[level], height: hop, eyes: asleep ? [0.1, 0.05, 0.05] : f.hit < 0.2 ? [1, 1, 0.8] : [0.9, 0.75, 0.3], squash: f.swap < 0.4 ? 0.4 + 1.5 * f.swap : 1 }); if (!asleep && f.hit < 0.08) glow(x, y - 5, 3, FOLK[level], 0.5);
      });

      // ---- Beat, slow: the toad, whose throat fills and empties with the two tones ----
      { const x = 108, y = 146, duck = T2 > 0.72 || mood.startle > 0.3 || hides(0.9); toad.ducked += ((duck ? 1 : 0) - toad.ducked) * (1 - Math.exp(-dt / 0.12)); const sac = still * (0.5 + 0.5 * S.beating) * (1 - toad.ducked); stamp("toad", toad.ducked > 0.5 || Math.sin(t * 0.7) > 0.985 ? 1 : 0, x, y, { eyes: [0.05, 0.05, 0.02], squash: 1 - 0.35 * toad.ducked }); const r2 = 1.4 + 3.3 * sac, lamp = lampAt(x, y); for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const q = (a * a + b * b * 1.25) / (r2 * r2); if (q < 1) paint(x - 0.5 + a, y - 0.4 + b * 0.8, y + 1, 0.82 * lamp[0] * (1.15 - 0.5 * q), 0.78 * lamp[1] * (1.15 - 0.5 * q), 0.4 * lamp[2] * (1.15 - 0.5 * q)); } }

      // ---- Beat, quick: rats. One gnaws at the bones while it is quiet; the faster the beating, the more of them run ----
      { const wantRats = hides(0.42) ? 0 : Math.round(1 + 10 * unit((beatHz - 1.5) / 9) + 4 * Math.max(0, T2 - 0.55)); if (rats.filter(r2 => !r2.leaving).length < wantRats && Math.random() < dt * 5) { const [x, y] = HOLES[Math.floor(Math.random() * 4)]; rats.push({ x, y, lane: rand(131, 201), dir: x < 192 ? 1 : -1, v: rand(0.7, 1.3), step: 0, sit: 0 }); }
        let keep = 0; for (let k = rats.length - 1; k >= 0; k--) { const r2 = rats[k]; if (++keep > wantRats) r2.leaving = true; const calm = T2 < 0.35 && beatHz < 1.6 && !r2.leaving; if (calm) { const bx2 = 90 + 14 * (keep - 1), by = 139; if (Math.hypot(r2.x - bx2, r2.y - by) < 4) { r2.sit = 1; stamp("rat", 2, r2.x, r2.y - (Math.sin(t * 9) > 0.3 ? 1 : 0) + 1, { flip: true, eyes: [0.02, 0.02, 0.02] }); continue; } r2.dir = Math.sign(bx2 - r2.x) || 1; r2.lane = by; } else if (r2.leaving) { const [hx, hy] = r2.x < 192 ? HOLES[2] : HOLES[3]; r2.dir = Math.sign(hx - r2.x); r2.lane = hy; if (Math.abs(r2.x - hx) < 5) { rats.splice(k, 1); continue; } }
          const speed = (34 + 9 * Math.min(9, beatHz) + 60 * mood.startle) * r2.v; r2.x += r2.dir * speed * go; r2.y = toward(r2.y, r2.lane, speed * 0.45 * go); r2.step += speed * go / 5; if (!calm && !r2.leaving && (r2.x < 36 || r2.x > 348)) { r2.dir = r2.x < 192 ? 1 : -1; r2.lane = rand(131, 201); } stamp("rat", Math.floor(r2.step) % 2, r2.x, r2.y, { flip: r2.dir < 0, eyes: [0.02, 0.02, 0.02], height: T2 > 0.5 ? Math.abs(Math.sin(r2.step * 1.5)) * 2 : 0 }); } }

      // ---- Fold: the slime. The sound folds and it splits: one, two, four, eight, a crowd. Unfold it and they run together again ----
      { const wantSlimes = hides(0.85) ? 0 : fold < 0.05 ? 0 : fold < 0.2 ? 1 : fold < 0.36 ? 2 : fold < 0.54 ? 4 : fold < 0.74 ? 8 : 13;
        if (!slimes.length && wantSlimes) { slimes.push({ x: 60, y: 176, size: 17, id: 0, z: 0, vz: 0, sq: 0.2, vsq: 0, dir: 1, wait: 0.6, hue: 0 }); puff(60, 176, 10, [0.5, 0.2, 0.7]); }
        S.split = (S.split ?? 0); splitWait -= go; if (slimes.length && slimes.length < wantSlimes && splitWait < 0) { splitWait = 0.13; const m = slimes.reduce((a, b) => b.size > a.size ? b : a), size = m.size * 0.82; m.size = size; m.vsq = 5; const kid = { ...m, id: slimeIds++, x: m.x + 4, dir: -m.dir, sq: 0.1, vsq: 5, vz: m.z > 6 ? m.vz : 62, vx: -26 * m.dir, vy: rand(-14, 14), hue: Math.random(), wait: 0.3 }; if (m.z < 6) m.vz = 48; slimes.push(kid); puff(m.x, m.y - 4, 8, [0.62, 0.25, 0.85], 34); }
        if (slimes.length > wantSlimes && splitWait < 0 && slimes.length) { splitWait = 0.22; if (slimes.length === 1) { slimes[0].size -= 3; if (slimes[0].size < 5) { puff(slimes[0].x, slimes[0].y, 8, [0.5, 0.2, 0.7]); slimes.pop(); } } else { const a = slimes.pop(), b = slimes.reduce((p, q) => Math.hypot(q.x - a.x, q.y - a.y) < Math.hypot(p.x - a.x, p.y - a.y) ? q : p); b.size = Math.min(17, Math.cbrt(b.size ** 3 + a.size ** 3)); b.vsq = -7; puff(a.x, a.y - 3, 5, [0.62, 0.25, 0.85]); } }
        slimes.sort((a, b) => a.y - b.y); slimes.forEach((m, k) => {
          m.vsq += (-150 * m.sq - 7 * m.vsq) * go; m.sq = Math.max(-0.45, Math.min(0.45, m.sq + m.vsq * go)); m.wait -= go; if (m.z <= 0 && m.wait < 0) { m.wait = rand(0.5, 1.3) * (1.25 - 0.85 * T2); m.vz = 38 + 55 * fold + 40 * mood.startle; m.vsq = 4; m.id ??= slimeIds++; const turn2 = 0.9 * Math.floor(t / 3) + m.id * 2.4, tx = (m.id % 2 ? 300 : 84) + 38 * Math.cos(turn2) + (m.id % 2 ? -1 : 1) * 12 * T2, ty = 176 + 25 * Math.sin(turn2 * 1.3); m.dir = Math.sign(tx - m.x) || 1; m.vx = (tx - m.x) * 0.5; m.vy = (ty - m.y) * 0.5; const far = Math.hypot(m.vx, m.vy); const most = 60 + 40 * T2; if (far > most) { m.vx *= most / far; m.vy *= most / far; } }
          if (m.vz || m.z > 0) { m.z += m.vz * go; m.vz -= 260 * go; m.x += (m.vx ?? 0) * go; m.y += (m.vy ?? 0) * go; if (m.z <= 0) { m.z = 0; m.vz = 0; m.vsq = -6; } }
          m.y = Math.max(136, Math.min(202, m.y)); m.x = Math.max(38, Math.min(346, m.x)); const wob = 0.10 * S.waveAt(((t * 0.6 + k * 0.21) % 1)) * (0.4 + strain), w = m.size * (1 - 0.5 * m.sq + wob), h = m.size * 0.92 * (1 + 0.7 * m.sq - wob), cy = m.y - h * 0.5 - m.z, lamp = lampAt(m.x, m.y), base1 = blend([0.55, 0.16, 0.85], [0.95, 0.2, 0.42], unit(T2 * 1.3 - 0.35) * 0.8 + 0.2 * m.hue); shade(m.x, m.y, Math.round(w * 0.7));
          for (let b = -Math.ceil(h); b <= h * 0.6; b++) for (let a = -Math.ceil(w); a <= w; a++) { const under = b > 0 ? 1.55 : 1, q = (a / (w * 0.72)) ** 2 + (b * under / (h * 0.62)) ** 2; if (q > 1) continue; const l = q > 0.8 ? 0.42 : 0.62 + 0.42 * (1 - q) - 0.028 * b, glassy = 0.16; paint(m.x + a, cy + b, m.y, base1[0] * l * (glassy + lamp[0] * 0.85), base1[1] * l * (glassy + lamp[1] * 0.85) + 0.02, base1[2] * l * (glassy + 0.10 + lamp[2] * 1.3)); }
          const e = Math.max(1, m.size * 0.24), shut = Math.sin(t * 1.3 + k * 5) > 0.985, wide = mood.startle > 0.3 || T2 > 0.6; for (const s of [-1, 1]) { const X = m.x + s * e + m.dir * 1.2, Y = cy - h * 0.08; if (shut) { paint(X, Y, m.y, 0.05, 0.02, 0.06); continue; } paint(X, Y, m.y, 0.95, 0.95, 0.9); if (m.size > 6) { paint(X, Y - 1, m.y, 0.95, 0.95, 0.9); paint(X + m.dir, Y - 1, m.y, 0.95, 0.95, 0.9); paint(X + m.dir, Y, m.y, 0.02, 0.01, 0.03); if (wide) { paint(X, Y + 1, m.y, 0.95, 0.95, 0.9); paint(X + m.dir, Y + 1, m.y, 0.95, 0.95, 0.9); } } else paint(X + (s > 0 ? 0 : 0), Y, m.y, 0.9, 0.9, 0.85); } if (m.size > 7) { paint(m.x + m.dir * 1.2, cy + h * 0.2, m.y, 0.06, 0.01, 0.05); if (T2 > 0.5) paint(m.x + m.dir * 1.2, cy + h * 0.2 + 1, m.y, 0.06, 0.01, 0.05); paint(m.x - w * 0.32, cy - h * 0.32, m.y, 0.95, 0.85, 1); paint(m.x - w * 0.32 + 1, cy - h * 0.32, m.y, 0.8, 0.65, 0.95); } });
      }

      // ---- Interval: two spirits, one for each tone. In tune they dance; out of tune they go for each other ----
      if (heard2 && tones > 0.02) {
        const near = [1, 1.2, 1.25, 1.3333, 1.5, 1.6667, 2, 2.5, 3, 4].reduce((a, r2) => Math.min(a, Math.abs(1200 * Math.log2(interval / r2))), 999), cross = unit((near - 14) / 45), apart = 19 + 27 * Math.log2(Math.max(1, interval)); quarrel += (cross - quarrel) * (1 - Math.exp(-dt / 0.4)); turnTwo += go * (1.1 + 0.8 * Math.min(4, beatHz) * 0.4 + 5 * quarrel);
        const mx = 192 + 96 * Math.sin(t * 0.23), my = 92 - 26 * unit(Math.log2(hz / 60) / 2.6) + 8 * Math.sin(t * 0.5); spirits.forEach((s, k) => {
          const a = turnTwo + Math.PI * k, fight = quarrel * (5 * Math.sin(t * 17 + k * 2) + 8 * Math.max(0, Math.sin(t * 3.1 + k * 3))), r2 = apart * (1 - 0.35 * quarrel * Math.max(0, Math.sin(t * 3.1))), tx = mx + r2 * Math.cos(a) + fight, ty = my + 0.55 * r2 * Math.sin(a) + fight * 0.6; { const nx = s.x + (tx - s.x) * (1 - Math.exp(-go / 0.12)); s.vx = go ? (nx - s.x) / go / 20 : 0; s.x = nx; } s.y += (ty - s.y) * (1 - Math.exp(-go / 0.12)); s.trail.unshift([s.x, s.y]); const long = Math.round(9 + 34 * airy); if (s.trail.length > long) s.trail.length = long;
          const c = blend(k ? [0.35, 0.8, 1] : [1, 0.72, 0.3], [1, 0.16, 0.1], quarrel * 0.85), much = unit(0.35 + 1.1 * tones); for (let i = s.trail.length - 1; i > 0; i--) { const [x, y] = s.trail[i], f = 1 - i / s.trail.length, r3 = 0.6 + 4.6 * f; for (let A = -5; A <= 5; A++) for (let B = -5; B <= 5; B++) if (A * A + B * B < r3 * r3 && !hidden(x + A, y + B)) { const j = 3 * (Math.round(y + B) * W + Math.round(x + A)); for (let q = 0; q < 3; q++) sum[j + q] = mix(sum[j + q], c[q] * 0.55, 0.20 * f * much); } }
          const dir = k ? Math.sign(spirits[0].x - s.x) || 1 : Math.sign(spirits[1].x - s.x) || 1, dotAt = (A, B, l) => { const X = Math.round(s.x) + A, Y = Math.round(s.y) + B; if (!hidden(X, Y)) put(X, Y, c[0] * l, c[1] * l, c[2] * l); }, ink = (A, B) => { const X = Math.round(s.x) + A * dir, Y = Math.round(s.y) + B; if (!hidden(X, Y)) put(X, Y, 0.02, 0.012, 0.035); };
          for (let B = -17; B <= 7; B++) for (let A = -9; A <= 9; A++) {
            const up = -B, lean = up > 0 ? Math.sin(t * 6 + k * 2 + up * 0.35) * up * 0.12 - s.vx * up * 0.012 : 0, a = A - lean; let wide;
            if (B >= 0) wide = 7 * Math.sqrt(Math.max(0, 1 - (B / 7.5) ** 2)); else if (k === 0) wide = 7 * (1 - up / 17) ** 0.75; else { const horn = Math.abs(Math.abs(a) - 4.2 - up * 0.05); wide = up < 5 ? 7 - up * 0.2 : horn < 2.4 * (1 - (up - 5) / 9) && up < 14 ? 99 : 0; }
            if (Math.abs(a) > wide) continue; const core = Math.hypot(a / 7, (B - 1) / 8.5), l = much * (core < 0.45 ? 1.25 : core < 0.8 ? 0.95 : 0.62) * (0.9 + 0.1 * Math.sin(t * 9 + B)); dotAt(A, B, l); if (core < 0.45) { const X = Math.round(s.x) + A, Y = Math.round(s.y) + B; if (!hidden(X, Y)) add(X, Y, 0.35 * much, 0.35 * much, 0.3 * much); }
          }
          const cross2 = quarrel > 0.5; for (const e of [-2, 3]) { ink(e, 0); ink(e, 1); ink(e + 1, 0); ink(e + 1, 1); if (!cross2) { ink(e, -1); } else ink(e < 0 ? e - 1 : e + 2, -1); }
          if (cross2) { for (let m = -2; m <= 4; m++) { ink(m, 4); ink(m, 5 + (m & 1)); } } else { ink(0, 4); ink(1, 5); ink(2, 4); }
          glow(s.x, s.y - 2, 9, c, 0.12 * much);
        }); if (quarrel > 0.5 && Math.random() < go * 9) puff((spirits[0].x + spirits[1].x) / 2, (spirits[0].y + spirits[1].y) / 2, 3, [1, 0.6, 0.2], 60);
      }

      // ---- the grid: a beetle comes out of the cable's end with the source's light, and carries it to whoever that row moves ----
      for (let k = couriers.length - 1; k >= 0; k--) { const b = couriers[k], [tx, ty] = courierTo(b.target), d = Math.hypot(tx - b.x, ty - b.y); b.age += go; const speed = 40 + 60 * b.age; b.vx += ((tx - b.x) / (d + 1) * speed - b.vx) * (1 - Math.exp(-go / 0.18)); b.vy += ((ty - b.y) / (d + 1) * speed - b.vy) * (1 - Math.exp(-go / 0.18)); b.x += b.vx * go + Math.sin(b.age * 17 + k) * 22 * go; b.y += b.vy * go + Math.cos(b.age * 13 + k) * 22 * go; if (!hidden(b.x, b.y)) { const up = Math.sin(t * 50 + k) > 0; put(b.x, b.y, 1.3 * b.c[0], 1.3 * b.c[1], 1.3 * b.c[2]); put(b.x + (b.vx > 0 ? -1 : 1), b.y, b.c[0] * 0.8, b.c[1] * 0.8, b.c[2] * 0.8); put(b.x, b.y - 1 - (up ? 1 : 0), 0.6, 0.6, 0.7); glow(b.x, b.y, 2.2, b.c, 0.32 * b.power); } if (d < 6 || b.age > 4) { couriers.splice(k, 1); puff(b.x, b.y, 5, b.c.map(v => v * 0.9), 30); flare[ENDOF[b.target]] = Math.max(flare[ENDOF[b.target]], b.power); if (b.target === 3) slimes.forEach(m => { m.vsq = 5; }); if (b.target === 0 || b.target === 1) spirits.forEach(s => { s.y -= 4; }); } }

      // ---- the Tube: a brass pipe along the front. Length pulls it out, Ends caps it, the stoker feeds it From tones, and its
      // wave shows through the glass. The mouse walks to where you Listen. Out of an open end come smoke rings, that last as Ring does ----
      { const half = 44 + 92 * length, y0 = 206, y1 = 213, xl = Math.round(192 - half), xr = Math.round(192 + half), hot2 = unit(strain * 1.3 - 0.3) * ringing; for (let x = xl; x <= xr; x++) { const u = (x - xl) / (xr - xl), joint = (x - xl) % 34 < 3 || xr - x < 3, glass = !joint && u > 0.06 && u < 0.94, fat = Math.round(hot2 * 1.3 * Math.max(0, Math.sin(u * 9 - t * 7))), lamp = lampAt(x, 190), w2 = 3 * waveAt2(u); for (let y = y0 - fat - (joint ? 1 : 0); y <= y1 + (joint ? 1 : 0); y++) { const v = (y - y0) / 7, sh = (v < 0.2 ? 1.25 : v < 0.45 ? 0.95 : v < 0.8 ? 0.6 : 0.32); if (glass && y > y0 && y < y1) { const line = Math.abs(y - (y0 + 3.5 - w2)); put(x, y, line < 0.8 ? 1.25 * tube + 0.08 : 0.03 + 0.12 * hot2, line < 0.8 ? mix(0.8, 0.25, hot2) * tube + 0.05 : 0.04, line < 0.8 ? mix(0.3, 0.05, hot2) * tube + 0.04 : 0.055); if (y === y0 + 1 && x % 7 < 3) add(x, y, 0.14, 0.15, 0.17); } else put(x, y, (0.78 * lamp[0] + 0.05) * sh + 0.5 * hot2 * sh, (0.54 * lamp[1] + 0.03) * sh + 0.1 * hot2 * sh, 0.2 * lamp[2] * sh + 0.01); } }
        [[xl, ends > 0, -1], [xr, ends > 1, 1]].forEach(([x, shut, side]) => { for (let y = y0 - 3; y <= y1 + 2; y++) for (let w = 0; w < 3; w++) { const lamp = lampAt(x, 190); put(x + side * w, y, (0.9 * lamp[0] + 0.05) * (1 - 0.25 * w), (0.62 * lamp[1] + 0.03) * (1 - 0.25 * w), 0.24 * lamp[2] * (1 - 0.25 * w)); } if (!shut) for (let y = y0 + 1; y < y1; y++) put(x + side * 2, y, 0.015, 0.01, 0.012); });
        ringWait -= go * (0.3 + 2.2 * ringing * tube); if (ringWait < 0 && heard2 && ringing > 0.05) { ringWait = 1; [[xl, ends > 0, -1], [xr, ends > 1, 1]].forEach(([x, shut, side]) => { if (!shut) rings.push({ x: x + side * 4, y: 209, vx: side * 15, age: 0, last: Math.min(9, 0.9 + ring * 0.45) }); }); } for (let k = rings.length - 1; k >= 0; k--) { const r2 = rings[k]; r2.age += go; const f = 1 - r2.age / r2.last; if (f < 0 || rings.length > 40) { rings.splice(k, 1); continue; } r2.x += r2.vx * go; r2.vx *= Math.exp(-go * 0.9); r2.y -= go * (15 + 7 * Math.min(3, r2.age)); const wide = 2.6 + 3.0 * r2.age ** 0.7, tall = 1.5 + 1.7 * r2.age ** 0.7, thick = 0.9 + 0.5 * r2.age ** 0.5; for (let B = -Math.ceil(tall + 3); B <= tall + 3; B++) for (let A = -Math.ceil(wide + 3); A <= wide + 3; A++) { const off = Math.abs(Math.hypot(A / wide, B / tall) - 1) * Math.min(wide, tall * 1.6), v = 0.36 * f * Math.max(0, 1 - off / (thick + 0.8)); if (v < 0.03) continue; const X = Math.round(r2.x + A + 1.5 * Math.sin(t + r2.y * 0.1)), Y = Math.round(r2.y + B); if (X < 31 || X > 352 || Y < 20 || Y >= H) continue; const i = Y * W + X; if (flags.data[4 * i]) continue; for (let c = 0; c < 3; c++) sum[3 * i + c] = mix(sum[3 * i + c], [0.60, 0.56, 0.60][c] * (0.5 + 0.8 * shine1), v); } }
        const target = xl + (xr - xl) * place, gap2 = target - mouse.x; mouse.x += Math.max(-1, Math.min(1, gap2 / 6)) * go * (26 + 60 * Math.min(1, Math.abs(gap2) / 60)); mouse.x = Math.max(xl, Math.min(xr, mouse.x)); mouse.step += Math.abs(gap2) > 2 ? go * 11 : 0; if (!hides(0.7)) stamp("mouse", Math.floor(mouse.step) % 2, mouse.x, y0 - 1 - Math.round(hot2), { flip: Math.abs(gap2) > 2 ? gap2 < 0 : mouse.x > 192, ground: false, eyes: [0.03, 0.02, 0.02], height: mood.startle > 0.65 ? 8 * Math.sin((1 - mood.startle) / 0.35 * Math.PI) : 0, skin: [0.7, 0.16, 0.12] });
        stoker.t += go * (0.8 + 5.5 * drive); const pump = Math.sin(stoker.t * 3) > 0 ? 0 : 1, sx2 = Math.max(41, xl - 11); if (drive > 0.02 && !hides(0.62)) { stamp("imp", pump, sx2, 213, { skin: [0.7, 0.2, 0.12], eyes: [1, 0.85, 0.3] }); const lamp = lampAt(sx2, 190); for (let x = 0; x < 6; x++) for (let y = 0; y < (pump ? 4 : 7); y++) put(sx2 + 5 + x, 213 - y, 0.4 * lamp[0] * (y % 2 ? 1 : 0.6), 0.2 * lamp[1] * (y % 2 ? 1 : 0.6), 0.1 * lamp[2]); if (pump) glow(xl - 1, 209, 2.5, [1, 0.45, 0.1], 0.5 * drive); } }
    }
    let slimeIds = 1, splitWait = 0, quarrel = 0, turnTwo = 0, heard2 = false, waveAt2 = () => 0;
    const spiritAt = k => [spirits[k].x, spirits[k].y];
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

    onHit = force => { mood.startle = Math.max(mood.startle, 0.55 + 0.45 * force); };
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
      glare += ((0.30 + 0.62 * swell) * (0.65 + 0.7 * p("tones")) * (1 - 0.6 * damp) - glare) * ease(0.09);
      const g1 = Math.max(0, glare + flutter), g2 = Math.max(0, glare - flutter * 0.7), a = torch[0], b = torch[1];
      const fire = blend([1, 1, 1], [0.95, 0.72, 1.7], fold), open = 0.5 + 0.3 * at.loud, near = candles * (0.45 + 0.9 * p("ring"));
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
      { const cool = Math.exp(-dt / (0.10 + 1.3 * airy)); for (let i = 0; i < 3 * W * 122; i++) if (warm[i] > 0.004) { sum[i] += warm[i]; warm[i] *= cool; } for (const line of hot) for (let i = 0; i < 480; i++) line[i] *= cool; for (let k = 0; k < 9; k++) flare[k] *= Math.exp(-dt / (0.3 + 0.5 * airy)); }

      // The wall. Strain, while the tube rings hard, opens crack after crack, until it falls. It stays down.
      const strain = p("strain"), push = Math.max(0, strain - 0.42) / 0.58 * ringing, [wx, wy, ww, wh] = data.wallBox;
      if (!wall.down) wall.harm += dt * push / 7;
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
        for (let n = 0; n < 5; n++) { const power = get(`col${k + 1}_row${n + 1}`) * coupling; if (power > 0.02 && signals.length < 40) signals.push({ k, target: row[n], end: ENDOF[row[n]], c: COLOURS[column[k]], power: Math.min(1, 0.3 + 1.6 * power), at: 0 }); }
      }
      for (let k = signals.length - 1; k >= 0; k--) {
        const one = signals[k], way = data.ways[one.k][one.end], from = one.at, line = hot[one.k]; one.at += 230 * dt;
        for (let i = Math.floor(from); i < one.at; i++) {
          if (i < 160) { for (let c = 0; c < 3; c++) line[3 * i + c] = Math.max(line[3 * i + c], 1.3 * one.c[c] * one.power); continue; }
        }
        if (one.at < 160) continue;
        signals.splice(k, 1); { const [x, y] = CABLES[one.k][159]; if (couriers.length < 12) couriers.push({ x, y, vx: 0, vy: -50, age: 0, target: one.target, c: one.c, power: one.power }); }
        for (const near of []) if (near && near.n > 40) { const d = Math.hypot(near.x - ex, near.y - ey); if (d < 34) { const v = 0.7 * one.power * (1 - d / 40); near.r = Math.max(near.r, v * one.c[0]); near.g = Math.max(near.g, v * one.c[1]); near.b = Math.max(near.b, v * one.c[2]); } }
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

      // Everyone.
      heard2 = heard; shine1 = g1; shine2 = g2; flameTint = fire; dim = open; waveAt2 = waveAt;
      courierTo = k => [spiritAt(0), spiritAt(1), [108, 140], slimes[0] ? [slimes[0].x, slimes[0].y - 6] : [60, 176], [Math.max(41, 192 - (44 + 92 * p("length")) - 11), 205], skullAt, [192 + 44 + 92 * p("length"), 206], [mouse.x, 200], [192 + 44 + 92 * p("length"), 206], [316, 82], [147 + 13 * lit, 110], [147 + 13 * lit, 110], rats[0] ? [rats[0].x, rats[0].y - 3] : [90, 136], [118, 62], [192, 206], [20, 100], [243, 147], [364, 100], [192, 64], [112, 190]][k];
      play(dt, { fold: p("fold"), strain, ringing, hz: Math.max(20, hz), interval: 1 + 3 * unit(p("interval")) ** (1 / 0.6), beatHz: 0.02 + 17.98 * unit(p("beat")) ** (1 / 0.3), place: p("place"), length: p("length"), ends, sift: p("sift"), airy, damp, drive: p("drive"), tones: p("tones"), tube: p("tube"), ring: 0.1 + 29.9 * unit(p("ring")) ** (1 / 0.35), drift: src[3], bright: unit(at.overtones.slice(24).reduce((a, v) => a + unit((v + 78) / 40), 0) / 15), voice: talk, beating: heard ? sine.beat : -1, useMemory: used, waveAt });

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
    dungeon.look = { signals, mood, slimes, rats, bats, couriers, rings, worm, spirits, sine, bell, runes, hands, beast, wall, at, get lit() { return lit; }, get flame() { return flame; } };
    requestAnimationFrame(frame);
  });
  return { told, moved };
}
