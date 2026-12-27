import { moonPhase } from './moon';

type Feat = [lat: number, lon: number, r: number, albedo: number];
const MARIA: Feat[] = [
  [32, -52, 12, 0.5],
  [20, -56, 13, 0.5],
  [6, -58, 12, 0.5],
  [-4, -48, 9, 0.52],
  [24, -42, 9, 0.52],
  [12, -46, 8, 0.52],
  [34, -16, 17, 0.5],
  [45, -31, 5, 0.52],
  [57, -34, 5.5, 0.58],
  [57, -18, 6, 0.58],
  [58, -2, 6, 0.58],
  [57, 13, 5.5, 0.6],
  [55, 26, 4, 0.6],
  [28, 17, 10, 0.58],
  [9, 28, 9, 0.5],
  [5, 37, 7.5, 0.5],
  [15, 24, 5.5, 0.52],
  [1, 25, 5, 0.52],
  [17, 59, 8.5, 0.45],
  [-3, 50, 6.5, 0.54],
  [-12, 52, 6.5, 0.54],
  [-15, 35, 5.5, 0.54],
  [-21, -17, 10, 0.55],
  [-10, -23, 5, 0.55],
  [-24, -39, 6, 0.5],
  [13, 4, 4.5, 0.56],
  [2, 1, 3, 0.58],
  [7, -31, 6, 0.56],
  [13, 86, 4, 0.55],
  [-2, 87, 4, 0.55],
];
const CRATERS: Feat[] = [
  [-43, -11, 2.6, 1.35],
  [10, -20, 2, 1.25],
  [8, -38, 1.3, 1.2],
  [24, -47, 1.3, 1.45],
  [52, -9, 1.8, 0.42],
  [-5, -68, 2.6, 0.42],
];
const D2R = Math.PI / 180;
function angDist(lat1: number, lon1: number, lat2: number, lon2: number) {
  const a =
    Math.sin(lat1 * D2R) * Math.sin(lat2 * D2R) +
    Math.cos(lat1 * D2R) * Math.cos(lat2 * D2R) * Math.cos((lon1 - lon2) * D2R);
  return Math.acos(Math.min(1, Math.max(-1, a))) / D2R;
}
function albedoAt(nx: number, ny: number, nz: number) {
  const lat = Math.asin(-ny) / D2R;
  const lon = Math.atan2(nx, nz) / D2R;
  const wob = Math.sin(lat * 0.37 + lon * 0.21) * 1.6 + Math.sin(lat * 0.11 - lon * 0.43) * 1.2;
  let a = 1 - 0.06 * Math.sin(lat * 0.9) * Math.sin(lon * 0.7);
  MARIA.forEach(([la, lo, r, al]) => {
    const d = angDist(lat, lon, la, lo);
    if (d < r + wob) a = Math.min(a, al + Math.max(0, (d - r + 3) / 12) * 0.15);
  });
  CRATERS.forEach(([la, lo, r, al]) => {
    if (angDist(lat, lon, la, lo) < r) a = al;
  });
  const dt = angDist(lat, lon, -43, -11);
  if (dt > 3 && dt < 60) {
    const bearing = Math.atan2(lon + 11, lat + 43);
    const ray = Math.max(0, Math.cos(bearing * 9) - 0.82) * 4;
    a += ray * 0.25 * (1 - dt / 60);
  }
  return a;
}
export function moonDots(phase = moonPhase().phase) {
  const STEP = 2.0;
  const R = 48;
  const a = phase * Math.PI * 2;
  const L = [Math.sin(a), 0, -Math.cos(a)];
  const out: { x: number; y: number; r: number; c: string }[] = [];
  for (let row = 0, y = STEP / 2; y < 100; row += 1, y += STEP * 0.866) {
    for (let x = STEP / 2 + (row % 2) * (STEP / 2); x < 100; x += STEP) {
      const nx = (x - 50) / R;
      const ny = (y - 50) / R;
      const n2 = nx * nx + ny * ny;
      if (n2 >= 1) continue;
      const nz = Math.sqrt(1 - n2);
      const cosI = nx * L[0] + ny * L[1] + nz * L[2];
      const day = Math.min(1, Math.max(0, (cosI + 0.04) / 0.1));
      const lit = day * (0.72 + 0.28 * Math.max(0, cosI));
      const albedo = albedoAt(nx, ny, nz);
      const shade = Math.min(1, lit);
      const edge = Math.min(1, (1 - Math.sqrt(n2)) * 12);
      if (day < 0.05) {
        out.push({ x, y, r: STEP * 0.22, c: 'rgb(70 78 120 / 55%)' });
        continue;
      }
      const r = STEP * 0.5 * (0.35 + 0.65 * shade) * (0.6 + 0.4 * edge);
      const t = Math.min(1, Math.max(0, (albedo - 0.42) / 0.58));
      const MARE = [92, 90, 84];
      const HIGH = [255, 243, 208];
      const base = MARE.map((m, i) => m + (HIGH[i] - m) * t);
      const bright = albedo > 1 ? 1 + (albedo - 1) * 0.6 : 1;
      const k = (0.5 + 0.5 * shade) * bright;
      out.push({
        x,
        y,
        r,
        c: `rgb(${base.map((v) => Math.min(255, Math.round(v * k))).join(' ')})`,
      });
    }
  }
  return out;
}

export function drawMoon(size: number, phase?: number) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d')!;
  const k = size / 160;
  const off = 30 * k;
  const ph = phase ?? moonPhase().phase;
  const illum = (1 - Math.cos(ph * Math.PI * 2)) / 2;
  const shift = Math.sin(ph * Math.PI * 2) * 22 * k * (1 - illum);
  const halo = g.createRadialGradient(
    size / 2 + shift,
    size / 2,
    40 * k,
    size / 2 + shift,
    size / 2,
    80 * k,
  );
  halo.addColorStop(0, `rgba(255,240,190,${(0.06 + 0.3 * illum).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(255,240,190,0)');
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);
  g.beginPath();
  g.arc(off + 50 * k, off + 50 * k, 48 * k, 0, Math.PI * 2);
  g.fillStyle = '#0b0a1e';
  g.fill();
  moonDots(ph).forEach((d) => {
    g.beginPath();
    g.arc(off + d.x * k, off + d.y * k, d.r * k, 0, Math.PI * 2);
    g.fillStyle = d.c;
    g.fill();
  });
  return c;
}

const moonCache = new Map<string, string>();
export function moonImage(size: number, phase: number) {
  const key = `${size}|${phase.toFixed(3)}`;
  const hit = moonCache.get(key);
  if (hit) return hit;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const px = Math.round(size * dpr);
  const c = document.createElement('canvas');
  c.width = px;
  c.height = px;
  const g = c.getContext('2d')!;
  const k = px / 100;
  g.beginPath();
  g.arc(50 * k, 50 * k, 48 * k, 0, Math.PI * 2);
  g.fillStyle = '#0b0a1e';
  g.fill();
  moonDots(phase).forEach((d) => {
    g.beginPath();
    g.arc(d.x * k, d.y * k, d.r * k, 0, Math.PI * 2);
    g.fillStyle = d.c;
    g.fill();
  });
  const url = c.toDataURL();
  moonCache.set(key, url);
  return url;
}
