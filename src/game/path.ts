export class PathInfo {
  readonly length: number;

  private cum: number[] = [0];

  constructor(readonly pts: [number, number][]) {
    let L = 0;
    for (let i = 1; i < pts.length; i += 1) {
      L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      this.cum.push(L);
    }
    this.length = L;
  }

  get start() {
    return { x: this.pts[0][0], z: this.pts[0][1] };
  }

  get end() {
    const e = this.pts[this.pts.length - 1];
    return { x: e[0], z: e[1] };
  }

  at(s: number) {
    const { pts, cum } = this;
    let i = 1;
    while (i < pts.length - 1 && cum[i] < s) i += 1;
    const a = pts[i - 1];
    const b = pts[i];
    const segLen = cum[i] - cum[i - 1] || 1;
    const t = Math.max(-0.5, Math.min(1.5, (s - cum[i - 1]) / segLen));
    const dx = (b[0] - a[0]) / segLen;
    const dz = (b[1] - a[1]) / segLen;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, dx, dz, nx: -dz, nz: dx };
  }

  project(x: number, z: number) {
    const { pts, cum } = this;
    let best = Infinity;
    let bestS = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const ax = pts[i - 1][0];
      const az = pts[i - 1][1];
      const dx = pts[i][0] - ax;
      const dz = pts[i][1] - az;
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      const qx = ax + dx * t;
      const qz = az + dz * t;
      const d = (x - qx) ** 2 + (z - qz) ** 2;
      if (d < best) {
        best = d;
        bestS = cum[i - 1] + Math.sqrt(l2) * t;
      }
    }
    return { s: bestS, dist: Math.sqrt(best) };
  }

  dirNear(x: number, z: number) {
    const { pts } = this;
    let best = Infinity;
    let bi = 1;
    for (let i = 1; i < pts.length; i += 1) {
      const ax = pts[i - 1][0];
      const az = pts[i - 1][1];
      const dx = pts[i][0] - ax;
      const dz = pts[i][1] - az;
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      const d = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2;
      if (d < best) {
        best = d;
        bi = i;
      }
    }
    const dx = pts[bi][0] - pts[bi - 1][0];
    const dz = pts[bi][1] - pts[bi - 1][1];
    const l = Math.hypot(dx, dz) || 1;
    return { x: dx / l, z: dz / l };
  }

  turns() {
    const W = 8;
    const out: { s: number; side: number }[] = [];
    let best: { s: number; side: number; a: number } | null = null;
    for (let s = W; s <= this.length - W; s += 1.5) {
      const p0 = this.at(s - W);
      const p1 = this.at(s);
      const p2 = this.at(s + W);
      const ax = p1.x - p0.x;
      const az = p1.z - p0.z;
      const bx = p2.x - p1.x;
      const bz = p2.z - p1.z;
      const la = Math.hypot(ax, az) || 1;
      const lb = Math.hypot(bx, bz) || 1;
      const a = Math.acos(Math.max(-1, Math.min(1, (ax * bx + az * bz) / (la * lb))));
      if (a > (40 * Math.PI) / 180) {
        const side = -az * bx + ax * bz > 0 ? 1 : -1;
        if (!best || a > best.a) best = { s, side, a };
      } else if (best) {
        if (!out.length || best.s - out[out.length - 1].s > 15)
          out.push({ s: best.s, side: best.side });
        best = null;
      }
    }
    if (best) out.push({ s: best.s, side: best.side });
    return out;
  }

  lateral(x: number, z: number, s: number) {
    const at = this.at(s);
    return (x - at.x) * at.nx + (z - at.z) * at.nz;
  }
}
