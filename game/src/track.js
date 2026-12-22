// Ember Bay circuit: one closed spline, sampled once, shared by physics,
// AI steering, lap timing, the minimap and every decoration placer.

export const TRACK_WIDTH = 196;
export const WORLD = { w: 2200, h: 1500 };

// Control points run counter-clockwise from the start straight (bottom).
const CONTROL = [
  [950, 1300], [1400, 1265], [1720, 1120], [1905, 865],
  [1760, 630], [1930, 400], [1660, 215], [1260, 310],
  [950, 185], [630, 270], [390, 185], [225, 430],
  [430, 660], [265, 905], [390, 1160], [620, 1285],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  const axis = (a, b, c, d) =>
    0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
  return {
    x: axis(p0[0], p1[0], p2[0], p3[0]),
    y: axis(p0[1], p1[1], p2[1], p3[1]),
  };
}

export function buildTrackSamples(perSegment = 18) {
  const pts = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) pts.push(catmullRom(p0, p1, p2, p3, j / perSegment));
  }
  // Tangents, normals and cumulative length for every sample.
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.dx = b.x - a.x; a.dy = b.y - a.y;
    const d = Math.hypot(a.dx, a.dy) || 1;
    a.tx = a.dx / d; a.ty = a.dy / d;      // tangent (direction of travel)
    a.nx = -a.ty; a.ny = a.tx;              // left-hand normal
    a.angle = Math.atan2(a.ty, a.tx);
    a.dist = length;
    length += d;
    a.seg = d;
  }
  pts.totalLength = length;
  return pts;
}

// Position on the centreline `index` samples along, shifted `lateral` px
// toward the left normal. Index wraps, so callers may run past either end.
export function pointAt(samples, index, lateral = 0) {
  const n = samples.length;
  const i = ((Math.floor(index) % n) + n) % n;
  const frac = index - Math.floor(index);
  const a = samples[i], b = samples[(i + 1) % n];
  return {
    x: a.x + (b.x - a.x) * frac + a.nx * lateral,
    y: a.y + (b.y - a.y) * frac + a.ny * lateral,
    angle: a.angle, tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, index: i,
  };
}

// Nearest centreline sample to (x, y). With a hint we only scan a window
// around it, which keeps a kart locked to its own stretch of circuit even
// where the loop folds back near itself.
export function nearestSample(samples, x, y, hint = -1) {
  const n = samples.length;
  let best = 0, bestD = Infinity;
  const scan = (i) => {
    const s = samples[((i % n) + n) % n];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestD) { bestD = d; best = ((i % n) + n) % n; }
  };
  if (hint < 0) { for (let i = 0; i < n; i++) scan(i); }
  else { for (let k = -46; k <= 46; k++) scan(hint + k); }
  const s = samples[best];
  const lateral = (x - s.x) * s.nx + (y - s.y) * s.ny;
  return { index: best, lateral, dist: Math.sqrt(bestD), sample: s };
}

export function isOnTrack(samples, x, y, hint) {
  return Math.abs(nearestSample(samples, x, y, hint).lateral) <= TRACK_WIDTH / 2;
}

// Small deterministic RNG so the scenery is identical on every load.
export function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Scatter trees, rocks and flower beds anywhere safely off the asphalt.
export function scatterDecor(samples, seed = 7) {
  const rnd = seededRandom(seed);
  const clearOfTrack = (x, y, margin) =>
    samples.every((s) => (s.x - x) ** 2 + (s.y - y) ** 2 > margin * margin);
  const trees = [], rocks = [], flowers = [], tufts = [];
  let guard = 0;
  while (trees.length < 130 && guard++ < 4000) {
    const x = 40 + rnd() * (WORLD.w - 80), y = 40 + rnd() * (WORLD.h - 80);
    if (clearOfTrack(x, y, TRACK_WIDTH / 2 + 52)) trees.push({ x, y, r: 17 + rnd() * 22, hue: rnd() });
  }
  guard = 0;
  while (rocks.length < 34 && guard++ < 2000) {
    const x = 40 + rnd() * (WORLD.w - 80), y = 40 + rnd() * (WORLD.h - 80);
    if (clearOfTrack(x, y, TRACK_WIDTH / 2 + 34)) rocks.push({ x, y, r: 8 + rnd() * 15, spin: rnd() * 6.28 });
  }
  guard = 0;
  while (flowers.length < 46 && guard++ < 3000) {
    const x = 40 + rnd() * (WORLD.w - 80), y = 40 + rnd() * (WORLD.h - 80);
    if (clearOfTrack(x, y, TRACK_WIDTH / 2 + 30)) {
      flowers.push({ x, y, r: 14 + rnd() * 22, tone: Math.floor(rnd() * 4) });
    }
  }
  for (let i = 0; i < 900; i++) {
    tufts.push({ x: rnd() * WORLD.w, y: rnd() * WORLD.h, r: 2 + rnd() * 4, light: rnd() > 0.5 });
  }
  return { trees, rocks, flowers, tufts };
}
