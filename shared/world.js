// World format 1. Heights in metres. North is negative Z.
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function random(seed) {
  let i = seed | 0;
  return () => {
    i = (i + 0x6d2b79f5) | 0;
    let t = Math.imul(i ^ (i >>> 15), 1 | i);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (t) => t * t * (3 - 2 * t);
export const mix = (a, b, t) => a + (b - a) * t;
const ramp = (lo, hi, t) => smooth(clamp((t - lo) / (hi - lo)));
export const coats = [
  "#efa13e",
  "#ee6346",
  "#54c5ab",
  "#8180d8",
  "#64b7df",
  "#d76691",
];
export const camp = [
  [-5.1, -4, 1.85],
  [5, -6, 1.65],
  [0, -3, 0.76],
  [-3.8, -1, 0.18],
  [3.7, -3, 0.18],
];
export function world(seed) {
  const rnd = random(seed),
    noiseTable = Float32Array.from({ length: 65536 }, rnd),
    phase = rnd() * 6.28;
  function noise(x, z, s) {
    x /= s;
    z /= s;
    const i = Math.floor(x),
      j = Math.floor(z),
      u = smooth(x - i),
      v = smooth(z - j);
    const a = (x, z) => noiseTable[(x & 255) + ((z & 255) << 8)];
    return mix(
      mix(a(i, j), a(i + 1, j), u),
      mix(a(i, j + 1), a(i + 1, j + 1), u),
      v,
    );
  }
  const river = (x) =>
    -37 +
    14 * Math.sin(x * 0.022) +
    24 * Math.sin(x * 0.009) +
    12 * Math.sin(x * 0.05 + phase) * ramp(25, 110, Math.abs(x));
  const width = (x) => 9 + 10 * noise(x, 300, 44);
  const size = 512,
    step = 4,
    n = 257,
    grid = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) {
    const x = (i % n) * step - size,
      z = Math.floor(i / n) * step - size,
      r = Math.hypot(x, z);
    const coast =
      Math.hypot(x * 0.97, z * 1.05) +
      65 * (noise(x, z, 83) - 0.5) +
      15 * Math.sin(z * 0.04);
    const d = Math.abs(z - river(x)) - width(x);
    const hills = 7 + 20 * noise(x, z, 73) + 5 * noise(x, z, 23);
    const mountains =
      Math.pow(noise(x, z, 95), 1.5) * 89 +
      noise(x, z, 39) * 26 +
      noise(x, z, 12) * 8;
    const peaks = ramp(105, 300, Math.max(-z, Math.abs(x) * 0.74, z * 0.56));
    let h = mix(4.8, hills, ramp(37, 178, r)) + mountains * peaks;
    // A broken alpine ridge frames the northern valley.
    const ridge = Math.abs(z + 325 + 38 * Math.sin(x * 0.019 + phase));
    h +=
      clamp(1 - ridge / 85) * (46 + 47 * noise(x, z, 38) + 9 * noise(x, z, 9));
    h = Math.min(
      h,
      (451 - coast) * 0.47,
      d < 0 ? Math.max(-6, d * 0.75) : d * 0.31 + d * d * 0.0025,
    );
    grid[i] = mix(4.8, h, ramp(12, 22, r));
  }
  // The two triangles match the render mesh, including their diagonal.
  function height(x, z) {
    const u = clamp((x + size) / step, 0, 255.99999),
      v = clamp((z + size) / step, 0, 255.99999);
    const a = Math.floor(u),
      b = Math.floor(v),
      i = a + n * b,
      p = u - a,
      q = v - b;
    return p + q <= 1
      ? grid[i] * (1 - p - q) + grid[i + 1] * p + grid[i + n] * q
      : grid[i + n + 1] * (p + q - 1) +
          grid[i + 1] * (1 - q) +
          grid[i + n] * (1 - p);
  }
  const trees = [],
    cells = new Map();
  function plant(x, z, s, kind) {
    let y = height(x, z);
    if (
      y < 1 ||
      y > 66 ||
      Math.hypot(x, z) < 11 ||
      (z < 0 && z > -44 && Math.abs(x) < 13)
    )
      return;
    const key = Math.floor(x / 10) + "," + Math.floor(z / 10);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push([x, z, 0.17 * s]);
    trees.push({ x, z, y, s, kind });
  }
  for (let i = 0; i < 14500; i++) {
    const x = rnd() * 960 - 480,
      z = rnd() * 960 - 480;
    if (noise(x, z, 53) + rnd() * 0.6 > 0.65)
      plant(x, z, 0.6 + rnd() * 1.2, rnd());
  }
  for (const [x, z, s] of [
    [-10, -9, 1.6],
    [-13, -6, 1],
    [-10, 6, 1.4],
    [9, -10, 1.4],
    [12, -5, 1.1],
    [10, 6, 1.45],
    [16, -14, 1.5],
    [-16, -12, 1.2],
  ])
    plant(x, z, s, 0.45);
  function blocked(x, z) {
    const hit = ([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < (r + 0.3) ** 2;
    if (Math.abs(x) < 9 && Math.abs(z) < 9 && camp.some(hit)) return true;
    for (let i = Math.floor((x - 1) / 10); i <= Math.floor((x + 1) / 10); i++)
      for (let j = Math.floor((z - 1) / 10); j <= Math.floor((z + 1) / 10); j++)
        if (cells.get(i + "," + j)?.some(hit)) return true;
    return false;
  }
  return { seed, grid, n, step, trees, height, noise, blocked, river };
}
export function spawn(id = 1) {
  return {
    x: [-1.65, 0, 1.7, -3.45, 3.45, 0][(id - 1) % 6],
    y: 4.8,
    z: id % 6 === 0 ? 5 : 2,
    yaw: 0,
    vy: 0,
    moving: false,
    swim: false,
    run: false,
  };
}
export function move(map, p, input, dt) {
  const { f = 0, r = 0, run = false, yaw = p.yaw, jump = false } = input;
  const magnitude = Math.hypot(f, r);
  const speed = ((p.swim ? 3.8 : run ? 9 : 4.6) * dt) / Math.max(1, magnitude);
  const dx = (Math.sin(yaw) * f + Math.cos(yaw) * r) * speed;
  const dz = (-Math.cos(yaw) * f + Math.sin(yaw) * r) * speed;
  const floor = map.height(p.x, p.z);
  if (jump && p.y <= floor + 0.03 && !p.swim) p.vy = 7.5;
  const can = (x, z) =>
    !map.blocked(x, z) && map.height(x, z) < p.y + 0.38 + speed * 0.95;
  if (can(p.x + dx, p.z)) p.x = clamp(p.x + dx, -500, 500);
  if (can(p.x, p.z + dz)) p.z = clamp(p.z + dz, -500, 500);
  const ground = map.height(p.x, p.z);
  p.vy -= 20 * dt;
  p.y += p.vy * dt;
  if (p.y <= Math.max(ground, -1.03)) {
    p.y = Math.max(ground, -1.03);
    p.vy = 0;
  }
  p.swim = ground < -1 && p.y < -0.85;
  p.moving = !!magnitude;
  p.yaw = yaw;
  p.run = !!run;
}
export function region(p) {
  return p.swim
    ? "水域"
    : Math.hypot(p.x, p.z) < 18
      ? "松风营地"
      : p.y > 63
        ? "雪脊"
        : p.y < 1.4
          ? "浅滩"
          : p.y > 32
            ? "云岭"
            : "青野";
}
