import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  ShapeUtils,
  Vector2,
} from 'three';
import {
  createBuildingMaterial,
  createGroundMaterial,
  createRoadMaterial,
  createSidewalkMaterial,
  createZebraMaterial,
} from './dither';

export interface MapData {
  attribution: string;
  origin: { lat: number; lon: number };
  roads: [number, number, string, number[]][];
  buildings: [number, number, string, number[], number?][];
  parks: [number, string, number[]][];
  entrances: [number, number, string, string][];
  stations: [number, number, string, string][];
  sidewalks: number[][];
  crossings: number[][];
  trees: number[];
  lamps: number[];
  treeSource?: string;
  signals: number[];
  props: number[];
}

export async function loadMapData(): Promise<MapData> {
  const mod = await import('./map/xinyi.json');
  return (mod.default ?? mod) as unknown as MapData;
}

const CELL = 20;
const CHUNK = 400;
const cellKey = (gx: number, gz: number) => gx * 100003 + gz;
export const TOWER_101 = { x: 22, z: 15 };

interface Poly {
  pts: Float32Array;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  h: number;
}

function hash(n: number) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

function ringArea(c: number[]) {
  let s = 0;
  const n = c.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    s += c[j * 2] * c[i * 2 + 1] - c[i * 2] * c[j * 2 + 1];
  }
  return s / 2;
}

function guessHeight(area: number, seed: number) {
  const r = hash(seed);
  if (area < 120) return 9 + r * 6;
  if (area < 400) return 13 + r * 12;
  if (area < 1500) return 18 + r * 22;
  return 14 + r * 30;
}

class GeoBuilder {
  pos: number[] = [];

  nor: number[] = [];

  uv: number[] = [];

  extra: number[] = [];

  push(x: number, y: number, z: number, nx: number, ny: number, nz: number, u = 0, v = 0, e = 0) {
    this.pos.push(x, y, z);
    this.nor.push(nx, ny, nz);
    this.uv.push(u, v);
    this.extra.push(e);
  }

  build(extraName?: string) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    if (extraName) g.setAttribute(extraName, new BufferAttribute(new Float32Array(this.extra), 1));
    g.computeBoundingSphere();
    g.computeBoundingBox();
    return g;
  }

  get empty() {
    return this.pos.length === 0;
  }
}

export interface StationInfo {
  name: string;
  x: number;
  z: number;
  line: 'red' | 'blue' | 'green' | 'brown';
}

export interface EntranceInfo {
  x: number;
  z: number;
  ref: string;
  station: string;
  line: StationInfo['line'];
}

const LINE_OF: Record<string, StationInfo['line']> = {
  台北101世貿: 'red',
  象山: 'red',
  信義安和: 'red',
  市政府: 'blue',
  國父紀念館: 'blue',
  永春: 'blue',
  忠孝敦化: 'blue',
  台北小巨蛋: 'green',
  南京三民: 'green',
  松山: 'green',
  松山轉運站: 'green',
};

export class CityMap {
  readonly group = new Group();

  readonly stations: StationInfo[] = [];

  readonly entrances: EntranceInfo[] = [];

  private polys: Poly[] = [];

  private grid = new Map<number, number[]>();

  readonly rooftops: number[] = [];

  readonly named = new Map<string, { x: number; z: number; h: number; ring: number[] }>();

  constructor(
    readonly data: MapData,
    readonly bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  ) {
    this.indexStations();
    this.buildGround();
    this.buildParks();
    this.buildRoads();
    this.buildBuildings();
  }

  private inBounds(x: number, z: number, pad = 0) {
    const b = this.bounds;
    return x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;
  }

  private indexStations() {
    this.data.stations.forEach(([x, z, name]) => {
      const key = name.replace('/', '');
      if (this.stations.some((s) => s.name === key && Math.hypot(s.x - x, s.z - z) < 300)) return;
      this.stations.push({ name: key, x, z, line: LINE_OF[key] ?? 'blue' });
    });
    this.data.entrances.forEach(([x, z, ref]) => {
      let best: StationInfo | null = null;
      let bd = 1e9;
      this.stations.forEach((s) => {
        const d = Math.hypot(s.x - x, s.z - z);
        if (d < bd) {
          bd = d;
          best = s;
        }
      });
      if (!best || bd > 260) return;
      const st = best as StationInfo;
      this.entrances.push({
        x,
        z,
        ref: ref.replace(/\D+$/, '') || ref,
        station: st.name,
        line: st.line,
      });
    });
  }

  private buildGround() {
    const g = new PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2);
    const m = new Mesh(g, createGroundMaterial(0.025));
    m.position.y = -0.02;
    m.renderOrder = -2;
    this.group.add(m);
  }

  private buildParks() {
    const parks = new GeoBuilder();
    const woods = new GeoBuilder();
    this.data.parks.forEach(([kind, , c]) => {
      if (!this.inBounds(c[0], c[1], 400)) return;
      const contour: Vector2[] = [];
      for (let i = 0; i < c.length; i += 2) contour.push(new Vector2(c[i], c[i + 1]));
      const tris = ShapeUtils.triangulateShape(contour, []);
      const b = kind ? woods : parks;
      const y = kind ? 0.03 : 0.02;
      tris.forEach(([a, bb, cc]) => {
        [a, cc, bb].forEach((k) => b.push(contour[k].x, y, contour[k].y, 0, 1, 0));
      });
    });
    if (!parks.empty) this.group.add(new Mesh(parks.build(), createGroundMaterial(0.24, 'green')));
    if (!woods.empty) this.group.add(new Mesh(woods.build(), createGroundMaterial(0.16, 'green')));
  }

  private buildRoads() {
    const chunks = new Map<string, GeoBuilder>();
    const sidewalk = new GeoBuilder();
    this.data.roads.forEach(([kind, width, , c]) => {
      if (!this.inBounds(c[0], c[1], 500)) return;
      const y = 0.04 + (6 - kind) * 0.004;
      const key = `${Math.floor(c[0] / CHUNK)},${Math.floor(c[1] / CHUNK)},${kind > 4 ? 1 : 0}`;
      let b = chunks.get(key);
      if (!b) {
        b = new GeoBuilder();
        chunks.set(key, b);
      }
      const hw = width / 2;
      let total = 0;
      for (let i = 0; i + 3 < c.length; i += 2)
        total += Math.hypot(c[i + 2] - c[i], c[i + 3] - c[i + 1]);
      const roadX = Math.min(width, 99) + 100 * Math.round(total);
      if (kind <= 3 && width >= 7) this.addRoadSidewalk(sidewalk, c, hw, total);
      if (kind <= 3) this.indexRoad(c, width);
      let along = 0;
      for (let i = 0; i + 3 < c.length; i += 2) {
        const x0 = c[i];
        const z0 = c[i + 1];
        const x1 = c[i + 2];
        const z1 = c[i + 3];
        const len = Math.hypot(x1 - x0, z1 - z0);
        if (len < 0.01) continue;
        const px = (-(z1 - z0) / len) * hw;
        const pz = ((x1 - x0) / len) * hw;
        const ex = ((x1 - x0) / len) * hw * 0.5;
        const ez = ((z1 - z0) / len) * hw * 0.5;
        const ax = x0 - ex;
        const az = z0 - ez;
        const bx = x1 + ex;
        const bz = z1 + ez;
        const v0 = along;
        const v1 = along + len;
        const quad = [
          [ax + px, az + pz, 0, v0],
          [ax - px, az - pz, 1, v0],
          [bx - px, bz - pz, 1, v1],
          [bx + px, bz + pz, 0, v1],
        ];
        [0, 2, 1, 0, 3, 2].forEach((k) => {
          const q = quad[k];
          b!.push(q[0], y, q[1], 0, 1, 0, q[2], q[3], roadX);
        });
        along += len;
      }
    });
    chunks.forEach((b, key) => {
      const mat = createRoadMaterial(key.endsWith(',1') ? 0.2 : 0.1);
      const mesh = new Mesh(b.build('aX'), mat);
      mesh.renderOrder = -1;
      this.group.add(mesh);
    });
    this.data.sidewalks.forEach((c) => {
      if (!this.inBounds(c[0], c[1], 400)) return;
      this.strip(sidewalk, c, -1.4, 1.4, 0.15, 0, true);
    });
    if (!sidewalk.empty) this.group.add(new Mesh(sidewalk.build(), createSidewalkMaterial(0.3)));
    const zebra = new GeoBuilder();
    this.data.crossings.forEach((c) => {
      if (!this.inBounds(c[0], c[1], 400)) return;
      this.strip(zebra, c, -2, 2, 0.07, 0, false);
    });
    if (!zebra.empty) {
      const zm = new Mesh(zebra.build(), createZebraMaterial());
      zm.renderOrder = -1;
      this.group.add(zm);
    }
  }

  private walkCells: Set<number> | null = null;

  private hasRealSidewalk(x: number, z: number) {
    if (!this.walkCells) {
      this.walkCells = new Set();
      this.data.sidewalks.forEach((c) => {
        for (let i = 0; i + 3 < c.length; i += 2) {
          const len = Math.hypot(c[i + 2] - c[i], c[i + 3] - c[i + 1]);
          const n = Math.max(1, Math.ceil(len / 3));
          for (let k = 0; k <= n; k += 1) {
            const px = c[i] + ((c[i + 2] - c[i]) * k) / n;
            const pz = c[i + 1] + ((c[i + 3] - c[i + 1]) * k) / n;
            this.walkCells!.add(cellKey(Math.floor(px / 6), Math.floor(pz / 6)));
          }
        }
      });
    }
    const cx = Math.floor(x / 6);
    const cz = Math.floor(z / 6);
    for (let dx = -1; dx <= 1; dx += 1)
      for (let dz = -1; dz <= 1; dz += 1)
        if (this.walkCells.has(cellKey(cx + dx, cz + dz))) return true;
    return false;
  }

  private roadGrid = new Map<number, number[]>();

  private indexRoad(c: number[], width: number) {
    for (let i = 0; i + 3 < c.length; i += 2) {
      const x0 = c[i];
      const z0 = c[i + 1];
      const x1 = c[i + 2];
      const z1 = c[i + 3];
      const minX = Math.floor(Math.min(x0, x1) / 30);
      const maxX = Math.floor(Math.max(x0, x1) / 30);
      const minZ = Math.floor(Math.min(z0, z1) / 30);
      const maxZ = Math.floor(Math.max(z0, z1) / 30);
      for (let gx = minX; gx <= maxX; gx += 1)
        for (let gz = minZ; gz <= maxZ; gz += 1) {
          const k = cellKey(gx, gz);
          let list = this.roadGrid.get(k);
          if (!list) {
            list = [];
            this.roadGrid.set(k, list);
          }
          list.push(x0, z0, x1, z1, width);
        }
    }
  }

  nearestRoad(x: number, z: number) {
    let best = { d: Infinity, w: 0, nx: 0, nz: 0, px: x, pz: z };
    const gx = Math.floor(x / 30);
    const gz = Math.floor(z / 30);
    for (let dx = -1; dx <= 1; dx += 1)
      for (let dz = -1; dz <= 1; dz += 1) {
        const list = this.roadGrid.get(cellKey(gx + dx, gz + dz));
        if (!list) continue;
        for (let i = 0; i < list.length; i += 5) {
          const ax = list[i];
          const az = list[i + 1];
          const ex = list[i + 2] - ax;
          const ez = list[i + 3] - az;
          const l2 = ex * ex + ez * ez || 1;
          const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2));
          const px = ax + ex * t;
          const pz = az + ez * t;
          const d = Math.hypot(x - px, z - pz);
          if (d < best.d) {
            const l = Math.sqrt(l2);
            let nx = d > 0.01 ? (x - px) / d : -ez / l;
            let nz = d > 0.01 ? (z - pz) / d : ex / l;
            if (d <= 0.01) {
              nx = -ez / l;
              nz = ex / l;
            }
            best = { d, w: list[i + 4], nx, nz, px, pz };
          }
        }
      }
    return best;
  }

  private addRoadSidewalk(b: GeoBuilder, c: number[], hw: number, total: number) {
    if (total < 20) return;
    [-1, 1].forEach((side) => {
      let probe = 0;
      let real = 0;
      for (let i = 0; i + 3 < c.length; i += 2) {
        const mx = (c[i] + c[i + 2]) / 2;
        const mz = (c[i + 1] + c[i + 3]) / 2;
        const len = Math.hypot(c[i + 2] - c[i], c[i + 3] - c[i + 1]) || 1;
        const nx = (-(c[i + 3] - c[i + 1]) / len) * side;
        const nz = ((c[i + 2] - c[i]) / len) * side;
        probe += 1;
        if (this.hasRealSidewalk(mx + nx * (hw + 2), mz + nz * (hw + 2))) real += 1;
      }
      if (real / probe > 0.4) return;
      const o0 = side > 0 ? hw : -hw - 3.2;
      const o1 = side > 0 ? hw + 3.2 : -hw;
      this.strip(b, c, o0, o1, 0.15, 7, true, side > 0 ? 0 : 1);
    });
  }

  private strip(
    b: GeoBuilder,
    c: number[],
    o0: number,
    o1: number,
    H: number,
    trim: number,
    curb: boolean,
    curbSide = 0,
  ) {
    let total = 0;
    for (let i = 0; i + 3 < c.length; i += 2)
      total += Math.hypot(c[i + 2] - c[i], c[i + 3] - c[i + 1]);
    let along = 0;
    for (let i = 0; i + 3 < c.length; i += 2) {
      const x0 = c[i];
      const z0 = c[i + 1];
      const dx = c[i + 2] - x0;
      const dz = c[i + 3] - z0;
      const len = Math.hypot(dx, dz);
      if (len < 0.01) continue;
      const t0 = Math.max(0, (trim - along) / len);
      const t1 = Math.min(1, (total - trim - along) / len);
      const v0 = along + t0 * len;
      const v1 = along + t1 * len;
      along += len;
      if (t1 <= t0) continue;
      const nx = -dz / len;
      const nz = dx / len;
      const ex = (dx / len) * 0.4;
      const ez = (dz / len) * 0.4;
      const ax = x0 + dx * t0 - ex;
      const az = z0 + dz * t0 - ez;
      const bx = x0 + dx * t1 + ex;
      const bz = z0 + dz * t1 + ez;
      const u0 = curbSide ? 1 : 0;
      const u1 = 1 - u0;
      const A = [ax + nx * o0, az + nz * o0];
      const B = [bx + nx * o0, bz + nz * o0];
      const C = [bx + nx * o1, bz + nz * o1];
      const D = [ax + nx * o1, az + nz * o1];
      const quad: [number[], number, number][] = [
        [A, u0, v0],
        [B, u0, v1],
        [C, u1, v1],
        [A, u0, v0],
        [C, u1, v1],
        [D, u1, v0],
      ];
      const cy = (B[1] - A[1]) * (D[0] - A[0]) - (B[0] - A[0]) * (D[1] - A[1]);
      const order = cy >= 0 ? [0, 1, 2, 3, 4, 5] : [0, 2, 1, 3, 5, 4];
      order.forEach((k) => {
        const [pt, u, v] = quad[k];
        b.push(pt[0], H, pt[1], 0, 1, 0, u, v);
      });
      if (!curb) continue;
      [
        [A, B, -1],
        [D, C, 1],
      ].forEach(([P, Q, sgn]) => {
        const p0 = P as number[];
        const p1 = Q as number[];
        const fx = nx * (sgn as number);
        const fz = nz * (sgn as number);
        const v = [
          [p0[0], 0, p0[1]],
          [p1[0], 0, p1[1]],
          [p1[0], H, p1[1]],
          [p0[0], H, p0[1]],
        ];
        const qx = p1[0] - p0[0];
        const qz = p1[1] - p0[1];
        const flip = -qz * fx + qx * fz < 0;
        const o = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
        o.forEach((k) => b.push(v[k][0], v[k][1], v[k][2], fx, 0, fz, 0, 0));
      });
    }
  }

  private buildBuildings() {
    const chunks = new Map<string, GeoBuilder>();
    this.data.buildings.forEach(([hRaw, minH, name, c], idx) => {
      let cx = 0;
      let cz = 0;
      const n = c.length / 2;
      for (let i = 0; i < c.length; i += 2) {
        cx += c[i];
        cz += c[i + 1];
      }
      cx /= n;
      cz /= n;
      const area = ringArea(c);
      if (name) this.named.set(name, { x: cx, z: cz, h: hRaw, ring: c });
      if (Math.hypot(cx - TOWER_101.x, cz - TOWER_101.z) < 45 && hRaw > 100) return;
      if (minH > 3) return;
      const h = hRaw > 2 ? hRaw : guessHeight(Math.abs(area), idx);
      this.addPoly(c, h);
      if (!this.inBounds(cx, cz, 650)) return;
      const key = `${Math.floor(cx / CHUNK)},${Math.floor(cz / CHUNK)}`;
      let b = chunks.get(key);
      if (!b) {
        b = new GeoBuilder();
        chunks.set(key, b);
      }
      const sign = area >= 0 ? 1 : -1;
      const ax = Math.round(h) + ((idx * 0.6180339) % 1) * 0.98;
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        const x0 = c[i * 2];
        const z0 = c[i * 2 + 1];
        const x1 = c[j * 2];
        const z1 = c[j * 2 + 1];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const len = Math.hypot(dx, dz) || 1;
        const nx = (sign * dz) / len;
        const nz = (-sign * dx) / len;
        const A = [x0, 0, z0];
        const B = [x1, 0, z1];
        const C = [x1, h, z1];
        const D = [x0, h, z0];
        const flip = -dz * nx + dx * nz < 0;
        const order = flip ? [A, C, B, A, D, C] : [A, B, C, A, C, D];
        order.forEach((p) => b!.push(p[0], p[1], p[2], nx, 0, nz, 0, 0, ax));
        const P = 1.1;
        const E = [x1, h + P, z1];
        const F = [x0, h + P, z0];
        const ord2 = flip ? [D, E, C, D, F, E] : [D, C, E, D, E, F];
        ord2.forEach((p) => b!.push(p[0], p[1], p[2], nx, 0, nz, 0, 0, ax));
        const inner = flip ? [D, C, E, D, E, F] : [D, E, C, D, F, E];
        inner.forEach((p) => b!.push(p[0], p[1], p[2], -nx, 0, -nz, 0, 0, ax));
      }
      const seed = (idx * 0.7548776) % 1;
      const A = Math.abs(area);
      if (A > 60 && this.inBounds(cx, cz, 300)) {
        let best = 0;
        let rot = 0;
        for (let i = 0; i < n; i += 1) {
          const j = (i + 1) % n;
          const ddx = c[j * 2] - c[i * 2];
          const ddz = c[j * 2 + 1] - c[i * 2 + 1];
          const l = ddx * ddx + ddz * ddz;
          if (l > best) {
            best = l;
            rot = Math.atan2(-ddz, ddx);
          }
        }
        if (h > 55) this.rooftops.push(2, cx, cz, h, rot);
        else {
          if (seed < 0.7)
            this.rooftops.push(0, cx + Math.cos(rot) * 1.5, cz - Math.sin(rot) * 1.5, h, rot);
          if (h < 30 && seed > 0.45 && A > 120)
            this.rooftops.push(1, cx - Math.cos(rot) * 2, cz + Math.sin(rot) * 2, h, rot);
        }
      }
      const contour: Vector2[] = [];
      for (let i = 0; i < n; i += 1) contour.push(new Vector2(c[i * 2], c[i * 2 + 1]));
      const tris = ShapeUtils.triangulateShape(contour, []);
      tris.forEach(([a, bb, cc]) => {
        const pa = contour[a];
        const pb = contour[bb];
        const pc = contour[cc];
        const ny = (pb.y - pa.y) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.y - pa.y);
        const list = ny >= 0 ? [pa, pb, pc] : [pa, pc, pb];
        list.forEach((p) => b!.push(p.x, h, p.y, 0, 1, 0, 0, 0, ax));
      });
    });
    const mat = createBuildingMaterial(0.62);
    chunks.forEach((b) => this.group.add(new Mesh(b.build('aX'), mat)));
  }

  private addPoly(c: number[], h: number) {
    const pts = new Float32Array(c);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < c.length; i += 2) {
      minX = Math.min(minX, c[i]);
      maxX = Math.max(maxX, c[i]);
      minZ = Math.min(minZ, c[i + 1]);
      maxZ = Math.max(maxZ, c[i + 1]);
    }
    const id = this.polys.length;
    this.polys.push({ pts, minX, maxX, minZ, maxZ, h });
    for (let gx = Math.floor(minX / CELL); gx <= Math.floor(maxX / CELL); gx += 1) {
      for (let gz = Math.floor(minZ / CELL); gz <= Math.floor(maxZ / CELL); gz += 1) {
        const key = gx * 100003 + gz;
        const list = this.grid.get(key);
        if (list) list.push(id);
        else this.grid.set(key, [id]);
      }
    }
  }

  addCircleBlock(x: number, z: number, r: number, h = 30) {
    const seg = 16;
    const c: number[] = [];
    for (let i = 0; i < seg; i += 1) {
      const a = (i / seg) * Math.PI * 2;
      c.push(x + Math.cos(a) * r, z + Math.sin(a) * r);
    }
    this.addPoly(c, h);
  }

  private static inside(p: Float32Array, x: number, z: number) {
    let inside = false;
    const n = p.length / 2;
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
      const xi = p[i * 2];
      const zi = p[i * 2 + 1];
      const xj = p[j * 2];
      const zj = p[j * 2 + 1];
      if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
    return inside;
  }

  isBlocked(x: number, z: number) {
    const list = this.grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
    if (!list) return false;
    for (let k = 0; k < list.length; k += 1) {
      const q = this.polys[list[k]];
      if (x < q.minX || x > q.maxX || z < q.minZ || z > q.maxZ) continue;
      if (CityMap.inside(q.pts, x, z)) return true;
    }
    return false;
  }

  resolve(out: { x: number; z: number }, r: number) {
    let hit = false;
    const seen = new Set<number>();
    for (let gx = Math.floor((out.x - r) / CELL); gx <= Math.floor((out.x + r) / CELL); gx += 1) {
      for (let gz = Math.floor((out.z - r) / CELL); gz <= Math.floor((out.z + r) / CELL); gz += 1) {
        const list = this.grid.get(gx * 100003 + gz);
        if (!list) continue;
        for (let k = 0; k < list.length; k += 1) {
          const id = list[k];
          if (seen.has(id)) continue;
          seen.add(id);
          const q = this.polys[id];
          if (out.x < q.minX - r || out.x > q.maxX + r || out.z < q.minZ - r || out.z > q.maxZ + r)
            continue;
          if (this.pushOut(q.pts, out, r)) hit = true;
        }
      }
    }
    return hit;
  }

  private pushOut(p: Float32Array, out: { x: number; z: number }, r: number) {
    const n = p.length / 2;
    let best = Infinity;
    let bx = 0;
    let bz = 0;
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
      const ax = p[j * 2];
      const az = p[j * 2 + 1];
      const dx = p[i * 2] - ax;
      const dz = p[i * 2 + 1] - az;
      const l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((out.x - ax) * dx + (out.z - az) * dz) / l2));
      const qx = ax + dx * t;
      const qz = az + dz * t;
      const d = (out.x - qx) ** 2 + (out.z - qz) ** 2;
      if (d < best) {
        best = d;
        bx = qx;
        bz = qz;
      }
    }
    const inside = CityMap.inside(p, out.x, out.z);
    const dist = Math.sqrt(best);
    if (!inside && dist >= r) return false;
    let nx = out.x - bx;
    let nz = out.z - bz;
    const l = Math.hypot(nx, nz) || 1;
    nx /= l;
    nz /= l;
    if (inside) {
      nx = -nx;
      nz = -nz;
    }
    out.x = bx + nx * (r + 0.01);
    out.z = bz + nz * (r + 0.01);
    return true;
  }

  freeNear(x: number, z: number, tries = 8, spread = 3) {
    if (!this.isBlocked(x, z)) return { x, z };
    for (let i = 0; i < tries; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const d = spread * (1 + i * 0.6);
      const nx = x + Math.cos(a) * d;
      const nz = z + Math.sin(a) * d;
      if (!this.isBlocked(nx, nz)) return { x: nx, z: nz };
    }
    return null;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o instanceof Mesh) {
        o.geometry.dispose();
        (o.material as { dispose(): void }).dispose();
      }
    });
  }
}
