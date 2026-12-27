type P = [number, number];

function along(path: P[], n: number): P[] {
  const seg: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i += 1) {
    const d = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    seg.push(d);
    total += d;
  }
  const out: P[] = [];
  for (let k = 0; k < n; k += 1) {
    let t = (k / n) * total;
    let i = 0;
    while (i < seg.length - 1 && t > seg[i]) {
      t -= seg[i];
      i += 1;
    }
    const f = seg[i] ? t / seg[i] : 0;
    out.push([
      path[i][0] + (path[i + 1][0] - path[i][0]) * f,
      path[i][1] + (path[i + 1][1] - path[i][1]) * f,
    ]);
  }
  return out;
}

function circle(cx: number, cy: number, r: number, n: number, a0 = 0, a1 = Math.PI * 2): P[] {
  const out: P[] = [];
  for (let k = 0; k < n; k += 1) {
    const a = a0 + ((a1 - a0) * k) / (n - (a1 - a0 >= Math.PI * 2 ? 0 : 1));
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
}

const HEART: P[] = (() => {
  const out: P[] = [];
  const n = 240;
  for (let k = 0; k < n; k += 1) {
    const t = (k / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    out.push([x / 17, y / 17 + 0.1]);
  }
  return out;
})();

function bez(a: P, b: P, c: P, d: P, n: number): P[] {
  const out: P[] = [];
  for (let k = 0; k < n; k += 1) {
    const t = k / (n - 1);
    const u = 1 - t;
    out.push([
      u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0],
      u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1],
    ]);
  }
  return out;
}

const INGOT: P[] = [
  ...bez([-0.9, 0.22], [-0.95, -0.72], [0.95, -0.72], [0.9, 0.22], 130),
  ...bez([-0.9, 0.22], [-0.66, 0.06], [-0.32, 0.06], [0, 0.08], 44),
  ...bez([0, 0.08], [0.32, 0.06], [0.66, 0.06], [0.9, 0.22], 44),
  ...circle(0, 0.1, 0.5, 84, 0.12, Math.PI - 0.12),
  ...circle(-0.04, 0.16, 0.34, 20, Math.PI * 0.55, Math.PI * 0.82),
  ...bez([-0.6, -0.12], [-0.42, -0.44], [0.42, -0.44], [0.6, -0.12], 40),
];

export const TAIWAN: P[] = (() => {
  const LL: P[] = [
    [121.56, 25.3],
    [121.85, 25.13],
    [122.0, 25.0],
    [121.83, 24.6],
    [121.75, 24.2],
    [121.6, 23.75],
    [121.45, 23.3],
    [121.25, 22.85],
    [120.98, 22.4],
    [120.9, 22.12],
    [120.82, 21.98],
    [120.73, 22.0],
    [120.66, 22.16],
    [120.6, 22.38],
    [120.3, 22.6],
    [120.15, 23.0],
    [120.1, 23.5],
    [120.25, 24.0],
    [120.55, 24.45],
    [120.9, 24.85],
    [121.1, 25.05],
    [121.4, 25.2],
    [121.56, 25.3],
  ];
  const k = Math.cos((23.6 * Math.PI) / 180);
  const pts = LL.map(([lon, lat]) => [((lon - 121.05) / 1.75) * k * 1.5, (lat - 23.6) / 1.75] as P);
  const ring = pts.slice(0, -1);
  const m = ring.length;
  const smooth: P[] = [];
  for (let i = 0; i < m; i += 1) {
    const p0 = ring[(i - 1 + m) % m];
    const p1 = ring[i];
    const p2 = ring[(i + 1) % m];
    const p3 = ring[(i + 2) % m];
    for (let q = 0; q < 12; q += 1) {
      const t = q / 12;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      smooth.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  smooth.push(smooth[0]);
  return along(smooth, 280);
})();

type CP = [number, number, number];
const tint = (pts: P[], c: number): CP[] => pts.map(([x, y]) => [x, y, c]);

function ellipse(cx: number, cy: number, rx: number, ry: number, n: number, rot = 0): P[] {
  const out: P[] = [];
  const c = Math.cos(rot);
  const sn = Math.sin(rot);
  for (let k = 0; k < n; k += 1) {
    const a = (k / n) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    out.push([cx + x * c - y * sn, cy + x * sn + y * c]);
  }
  return out;
}

export const SHEEP: CP[] = (() => {
  const wool: P[] = [];
  const bumps = 11;
  for (let b = 0; b < bumps; b += 1) {
    const ac = (b / bumps) * Math.PI * 2 + 0.2;
    const bx = Math.cos(ac) * 0.66;
    const by = -0.02 + Math.sin(ac) * 0.64;
    wool.push(...circle(bx, by, 0.22, 11, ac - Math.PI * 0.45, ac + Math.PI * 0.45));
  }
  const face: P[] = [];
  const fn = 64;
  for (let k = 0; k < fn; k += 1) {
    const a = (k / fn) * Math.PI * 2;
    const rr = 1 + 0.1 * Math.abs(Math.cos(a * 3.5));
    face.push([0.02 + Math.cos(a) * 0.44 * rr, 0.12 + Math.sin(a) * 0.32 * rr]);
  }
  const ears = [
    ...ellipse(-0.47, 0.22, 0.11, 0.07, 18, -0.35),
    ...ellipse(0.55, 0.34, 0.11, 0.07, 18, 0.45),
  ];
  const dot = (cx: number, cy: number, r: number): P[] => [...circle(cx, cy, r, 6), [cx, cy]];
  const eyes = [...dot(-0.15, 0.17, 0.045), ...dot(0.19, 0.17, 0.045)];
  const mouth = [
    ...circle(-0.03, 0.06, 0.06, 6, Math.PI * 1.1, Math.PI * 1.9),
    ...circle(0.09, 0.06, 0.06, 6, Math.PI * 1.1, Math.PI * 1.9),
  ];
  const cheeks = [...circle(-0.29, 0.04, 0.055, 7), ...circle(0.33, 0.04, 0.055, 7)];
  const hooves = [
    ...circle(-0.24, -0.82, 0.08, 10, Math.PI, Math.PI * 2),
    ...circle(0.28, -0.8, 0.08, 10, Math.PI, Math.PI * 2),
  ];
  return [
    ...tint(wool, 0),
    ...tint(face, 1),
    ...tint(ears, 1),
    ...tint(eyes, 0),
    ...tint(mouth, 0),
    ...tint(cheeks, 2),
    ...tint(hooves, 1),
  ];
})();

function thick(pts: P[], inset: number, cy: number): CP[] {
  const inner: P[] =
    inset > 0
      ? pts
          .filter((_, k) => k % 2 === 0)
          .map(([x, y]) => [x * (1 - inset), cy + (y - cy) * (1 - inset)])
      : [];
  const side: P[] = [];
  [0.25, 0.5, 0.75, 1].forEach((f, layer) => {
    pts.forEach(([x, y], k) => {
      if ((k + layer) % 3 === 0) side.push([x + 0.06 * f, y - 0.075 * f]);
    });
  });
  return [...tint(side, 1), ...tint(inner, 0), ...tint(pts, 0)];
}

export const YEAR: P[] = (() => {
  const two = (cx: number): P[] => [
    ...circle(cx, 0.17, 0.17, 30, Math.PI * 0.95, -Math.PI * 0.25),
    ...bez([cx + 0.12, 0.05], [cx + 0.06, -0.08], [cx - 0.12, -0.2], [cx - 0.17, -0.36], 22),
    ...along(
      [
        [cx - 0.17, -0.36],
        [cx + 0.19, -0.36],
      ],
      14,
    ),
  ];
  const zero = (cx: number): P[] => ellipse(cx, 0, 0.17, 0.36, 60);
  const seven = (cx: number): P[] => [
    ...along(
      [
        [cx - 0.17, 0.36],
        [cx + 0.18, 0.36],
      ],
      14,
    ),
    ...bez([cx + 0.18, 0.36], [cx + 0.06, 0.14], [cx - 0.04, -0.12], [cx - 0.06, -0.36], 26),
  ];
  const X = [-0.75, -0.25, 0.25, 0.75];
  return [...two(X[0]), ...zero(X[1]), ...two(X[2]), ...seven(X[3])];
})();

export const SHAPES = [
  { name: 'sheep', pts: SHEEP, palette: 6, scale: 1.35 },
  { name: 'heart', pts: thick(HEART, 0.05, -0.04), palette: 7 },
  { name: 'ingot', pts: thick(INGOT, 0, 0), palette: 8 },
  { name: 'taiwan', pts: thick(TAIWAN, 0.07, 0), palette: 9 },
  { name: 'year', pts: thick(YEAR, 0, 0), palette: 0 },
] as const;
