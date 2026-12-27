import { Group, InstancedMesh, Matrix4, Quaternion, Vector3, Euler } from 'three';
import { createDitherMaterial, createGlowMaterial, Tint } from './dither';
import { personGeometry, glowStickGeometry } from './models';
import type { CityMap } from './map';
import type { PathInfo } from './path';

const TINTS: Tint[] = ['white', 'red', 'blue', 'pink', 'purple', 'gold'];
const STICK_TINTS: Tint[] = ['pink', 'green', 'blue', 'gold'];
const VARIANTS = 2;
const GRID = 2;
const RECYCLE_DIST = 80;

const m4 = new Matrix4();
const q = new Quaternion();
const e = new Euler();
const p = new Vector3();
const s = new Vector3(1.15, 1.15, 1.15);

export class Crowd {
  readonly group = new Group();

  private meshes: InstancedMesh[] = [];

  private sticks: InstancedMesh[] = [];

  private slot: Int32Array;

  private mesh: Int32Array;

  private stick: Int32Array;

  private stickSlot: Int32Array;

  x: Float32Array;

  z: Float32Array;

  private vx: Float32Array;

  private vz: Float32Array;

  private yaw: Float32Array;

  private speed: Float32Array;

  private phase: Float32Array;

  private mode: Uint8Array;

  private fly: Float32Array;

  active = 0;

  private grid = new Map<number, number[]>();

  private frame = 0;

  private path: PathInfo | null = null;

  private width = 16;

  constructor(
    private map: CityMap,
    readonly max: number,
  ) {
    const perMesh = Math.ceil(max / (TINTS.length * VARIANTS)) + 1;
    for (let v = 0; v < VARIANTS; v += 1) {
      TINTS.forEach((tint, ti) => {
        const geo = personGeometry(v === 1, ti + v * 2, ti + v);
        const mat = createDitherMaterial({
          tint,
          albedo: tint === 'white' ? 0.75 : 0.9,
          emissive: 0.04,
          ink: true,
        });
        const im = new InstancedMesh(geo, mat, perMesh);
        im.count = 0;
        im.frustumCulled = false;
        this.meshes.push(im);
        this.group.add(im);
      });
    }
    const stickGeo = glowStickGeometry();
    const stickPer = Math.ceil(max / STICK_TINTS.length) + 1;
    STICK_TINTS.forEach((tint) => {
      const im = new InstancedMesh(
        stickGeo,
        createGlowMaterial(tint, { emissive: 1, glow: true }),
        stickPer,
      );
      im.count = 0;
      im.frustumCulled = false;
      this.sticks.push(im);
      this.group.add(im);
    });
    this.slot = new Int32Array(max);
    this.mesh = new Int32Array(max);
    this.stick = new Int32Array(max).fill(-1);
    this.stickSlot = new Int32Array(max);
    this.x = new Float32Array(max);
    this.z = new Float32Array(max);
    this.vx = new Float32Array(max);
    this.vz = new Float32Array(max);
    this.yaw = new Float32Array(max);
    this.speed = new Float32Array(max);
    this.phase = new Float32Array(max);
    this.mode = new Uint8Array(max);
    this.fly = new Float32Array(max);
  }

  populate(path: PathInfo, density: number, width: number, from = 0) {
    this.path = path;
    this.width = width;
    this.active = Math.round(this.max * Math.min(1, Math.max(0.08, density)));
    this.meshes.forEach((m) => {
      m.count = 0;
    });
    this.sticks.forEach((m) => {
      m.count = 0;
    });
    for (let i = 0; i < this.active; i += 1) {
      const mi = i % this.meshes.length;
      this.mesh[i] = mi;
      this.slot[i] = this.meshes[mi].count;
      this.meshes[mi].count += 1;
      const cheer = mi >= TINTS.length;
      if (cheer && Math.random() < 0.35) {
        const si = i % this.sticks.length;
        this.stick[i] = si;
        this.stickSlot[i] = this.sticks[si].count;
        this.sticks[si].count += 1;
      } else this.stick[i] = -1;
      this.spawn(i, from - 25 + Math.random() * 120);
      const r = Math.random();
      this.mode[i] = r < 0.62 ? 0 : r < 0.8 ? 1 : r < 0.92 ? 2 : 3;
      this.phase[i] = Math.random() * 10;
      this.speed[i] = 0.7 + Math.random() * 0.8;
    }
    this.meshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
  }

  private spawn(i: number, along: number) {
    const path = this.path!;
    const sAt = Math.max(0, Math.min(path.length + 30, along));
    const pt = path.at(sAt);
    for (let k = 0; k < 6; k += 1) {
      const off = (Math.random() * 2 - 1) * this.width;
      const x = pt.x + pt.nx * off + (Math.random() - 0.5) * 6;
      const z = pt.z + pt.nz * off + (Math.random() - 0.5) * 6;
      if (!this.map.isBlocked(x, z)) {
        this.x[i] = x;
        this.z[i] = z;
        this.fly[i] = 0;
        return;
      }
    }
    this.x[i] = pt.x + (Math.random() - 0.5) * 3;
    this.z[i] = pt.z + (Math.random() - 0.5) * 3;
  }

  shove(cx: number, cz: number, r: number, dx: number, dz: number, power: number) {
    for (let i = 0; i < this.active; i += 1) {
      const ox = this.x[i] - cx;
      const oz = this.z[i] - cz;
      if (ox * ox + oz * oz > r * r) continue;
      this.vx[i] += dx * power;
      this.vz[i] += dz * power;
    }
  }

  countNear(x: number, z: number, r: number) {
    let n = 0;
    const r2 = r * r;
    for (let gx = Math.floor((x - r) / GRID); gx <= Math.floor((x + r) / GRID); gx += 1) {
      for (let gz = Math.floor((z - r) / GRID); gz <= Math.floor((z + r) / GRID); gz += 1) {
        const list = this.grid.get(gx * 100003 + gz);
        if (!list) continue;
        for (let k = 0; k < list.length; k += 1) {
          const i = list[k];
          const dx = this.x[i] - x;
          const dz = this.z[i] - z;
          if (dx * dx + dz * dz < r2) n += 1;
        }
      }
    }
    return n;
  }

  update(
    dt: number,
    t: number,
    player: { x: number; z: number; s: number; r: number },
    pushPower: number,
  ) {
    const { path } = this;
    if (!path) return 0;
    this.frame += 1;
    this.grid.clear();
    for (let i = 0; i < this.active; i += 1) {
      const key = Math.floor(this.x[i] / GRID) * 100003 + Math.floor(this.z[i] / GRID);
      const list = this.grid.get(key);
      if (list) list.push(i);
      else this.grid.set(key, [i]);
    }

    let block = 0;
    const PR = player.r;
    const near = (PR + 1) * (PR + 1);
    for (let i = 0; i < this.active; i += 1) {
      let x = this.x[i];
      let z = this.z[i];
      const md = this.mode[i];
      const dpx = x - player.x;
      const dpz = z - player.z;
      const dist2 = dpx * dpx + dpz * dpz;
      if (dist2 > RECYCLE_DIST * RECYCLE_DIST) {
        this.spawn(i, player.s + 15 + Math.random() * 60);
        continue;
      }
      let wx = 0;
      let wz = 0;
      if (md === 0 || md === 1) {
        const dir = path.dirNear(x, z);
        const sgn = md === 0 ? 1 : -1;
        wx = dir.x * sgn * this.speed[i];
        wz = dir.z * sgn * this.speed[i];
      }
      const damp = Math.exp(-dt * 3);
      this.vx[i] *= damp;
      this.vz[i] *= damp;
      x += (wx + this.vx[i]) * dt;
      z += (wz + this.vz[i]) * dt;

      const ddx = x - player.x;
      const ddz = z - player.z;
      const d2 = ddx * ddx + ddz * ddz;
      if (d2 < near) {
        const d = Math.sqrt(d2) || 0.01;
        if (d < PR + 0.3) {
          const push = (PR + 0.3 - d) / d;
          x += ddx * push * 0.6;
          z += ddz * push * 0.6;
          block += 1;
          if (pushPower > 0) {
            this.vx[i] += (ddx / d) * pushPower;
            this.vz[i] += (ddz / d) * pushPower;
            this.fly[i] = 0.6;
          }
        } else block += 0.35;
      }
      const list = this.grid.get(Math.floor(x / GRID) * 100003 + Math.floor(z / GRID));
      if (list && list.length > 1) {
        for (let k = 0; k < list.length; k += 1) {
          const j = list[k];
          if (j === i) continue;
          const ox = x - this.x[j];
          const oz = z - this.z[j];
          const o2 = ox * ox + oz * oz;
          if (o2 < 0.36 && o2 > 1e-6) {
            const o = Math.sqrt(o2);
            x += (ox / o) * (0.6 - o) * 0.5;
            z += (oz / o) * (0.6 - o) * 0.5;
          }
        }
      }
      if ((i + this.frame) % 3 === 0) {
        const pos = { x, z };
        if (this.map.resolve(pos, 0.3)) {
          x = pos.x;
          z = pos.z;
        }
      }
      const mx = x - this.x[i];
      const mz = z - this.z[i];
      this.x[i] = x;
      this.z[i] = z;
      if (mx * mx + mz * mz > 1e-5) {
        const target = Math.atan2(mx, mz);
        let dy = target - this.yaw[i];
        dy = ((((dy + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
        this.yaw[i] += dy * Math.min(1, dt * 6);
      }
      this.fly[i] = Math.max(0, this.fly[i] - dt);

      const ph = this.phase[i] + t * (md === 2 ? 7 : 9) * this.speed[i];
      let y = Math.abs(Math.sin(ph)) * 0.06;
      let yaw = this.yaw[i];
      let tilt = 0;
      if (md === 2) y = Math.abs(Math.sin(ph)) * 0.55;
      if (md === 3) yaw = t * 4 + this.phase[i];
      if (this.fly[i] > 0) {
        y += Math.sin((this.fly[i] / 0.6) * Math.PI) * 1.4;
        tilt = this.fly[i] * 4;
      }
      e.set(tilt, yaw, 0);
      q.setFromEuler(e);
      p.set(x, y, z);
      m4.compose(p, q, s);
      this.meshes[this.mesh[i]].setMatrixAt(this.slot[i], m4);
      if (this.stick[i] >= 0) this.sticks[this.stick[i]].setMatrixAt(this.stickSlot[i], m4);
    }
    this.meshes.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
    this.sticks.forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
    });
    return Math.min(1, block / 14);
  }

  dispose() {
    this.meshes.forEach((m) => {
      m.geometry.dispose();
      (m.material as { dispose(): void }).dispose();
      m.dispose();
    });
    this.sticks.forEach((m) => {
      (m.material as { dispose(): void }).dispose();
      m.dispose();
    });
  }
}
