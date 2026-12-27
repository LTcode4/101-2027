import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';

function createSparkMaterial() {
  return new ShaderMaterial({
    uniforms: { uPR: { value: 2 } },
    vertexShader: `
      attribute vec3 color;
      attribute float size;
      uniform float uPR;
      varying vec3 vColor;
      void main() {
        vColor = color;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = max(1.0, size * uPR * (600.0 / max(1.0, -mv.z)));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float glow = exp(-d * d * 4.5);
        float core = smoothstep(0.42, 0.0, d);
        float lum = max(vColor.r, max(vColor.g, vColor.b));
        vec3 c = vColor * glow + vec3(1.0, 0.97, 0.9) * core * lum * 0.85;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
    blending: AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
}

export type BurstKind = 'peony' | 'chrys' | 'willow' | 'ring' | 'pistil';
const KINDS: BurstKind[] = ['peony', 'chrys', 'chrys', 'willow', 'ring', 'pistil', 'pistil'];
const GOLD = 0xffc868;

const PALETTES = [
  [0xffd36b, 0xffffff],
  [0xff6fb5, 0xffd36b],
  [0x2f8be6, 0xffffff],
  [0x2fae6a, 0xffd36b],
  [0xe3002c, 0xffd36b],
  [0x9b7bff, 0xff6fb5],
  [0xfff4dc, 0xffc27a, 0xff7fa8],
  [0xff4d8d, 0xff9ac2],
  [0xffc94a, 0xfff0a0],
  [0x5ad1ff, 0x7dffb6],
];

const tmpColor = new Color();

export class Fireworks {
  readonly points: Points;

  private pos: Float32Array;

  private vel: Float32Array;

  private col: Float32Array;

  private base: Float32Array;

  private size: Float32Array;

  private life: Float32Array;

  private maxLife: Float32Array;

  private grav: Float32Array;

  private next = 0;

  private trail: Float32Array;

  private glitter: Float32Array;

  private dragK: Float32Array;

  private emitAcc: Float32Array;

  private tail: {
    points: Points;
    pos: Float32Array;
    vel: Float32Array;
    col: Float32Array;
    base: Float32Array;
    size: Float32Array;
    life: Float32Array;
    maxLife: Float32Array;
    next: number;
    max: number;
  };

  readonly tailPoints: Points;

  constructor(readonly max = 5000) {
    const g = new BufferGeometry();
    this.pos = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.base = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.life = new Float32Array(max);
    this.maxLife = new Float32Array(max);
    this.grav = new Float32Array(max).fill(1);
    this.trail = new Float32Array(max);
    this.glitter = new Float32Array(max);
    this.dragK = new Float32Array(max).fill(1.6);
    this.emitAcc = new Float32Array(max);
    g.setAttribute('position', new BufferAttribute(this.pos, 3));
    g.setAttribute('color', new BufferAttribute(this.col, 3));
    g.setAttribute('size', new BufferAttribute(this.size, 1));
    this.points = new Points(g, createSparkMaterial());
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;

    const tm = Math.round(max * 1.6);
    const tg = new BufferGeometry();
    this.tail = {
      points: null as unknown as Points,
      pos: new Float32Array(tm * 3),
      vel: new Float32Array(tm * 3),
      col: new Float32Array(tm * 3),
      base: new Float32Array(tm * 3),
      size: new Float32Array(tm),
      life: new Float32Array(tm),
      maxLife: new Float32Array(tm),
      next: 0,
      max: tm,
    };
    tg.setAttribute('position', new BufferAttribute(this.tail.pos, 3));
    tg.setAttribute('color', new BufferAttribute(this.tail.col, 3));
    tg.setAttribute('size', new BufferAttribute(this.tail.size, 1));
    this.tail.points = new Points(tg, this.points.material);
    this.tail.points.frustumCulled = false;
    this.tail.points.renderOrder = 9;
    this.tailPoints = this.tail.points;
    this.points.add(this.tail.points);
  }

  private put(
    at: Vector3,
    vx: number,
    vy: number,
    vz: number,
    hex: number,
    o: { life: number; size: number; grav: number; trail: number; glitter: number; drag: number },
  ) {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    this.pos[i * 3] = at.x;
    this.pos[i * 3 + 1] = at.y;
    this.pos[i * 3 + 2] = at.z;
    this.vel[i * 3] = vx;
    this.vel[i * 3 + 1] = vy;
    this.vel[i * 3 + 2] = vz;
    tmpColor.setHex(hex);
    this.base[i * 3] = tmpColor.r;
    this.base[i * 3 + 1] = tmpColor.g;
    this.base[i * 3 + 2] = tmpColor.b;
    this.life[i] = o.life;
    this.maxLife[i] = o.life;
    this.size[i] = o.size;
    this.grav[i] = o.grav;
    this.trail[i] = o.trail;
    this.glitter[i] = o.glitter;
    this.dragK[i] = o.drag;
    this.emitAcc[i] = 0;
  }

  burst(
    at: Vector3,
    opts: {
      count?: number;
      speed?: number;
      size?: number;
      life?: number;
      palette?: number;
      kind?: BurstKind;
    } = {},
  ) {
    const count = opts.count ?? 220;
    const speed = opts.speed ?? 38;
    const pal = PALETTES[opts.palette ?? Math.floor(Math.random() * PALETTES.length)];
    const kind: BurstKind =
      opts.kind ?? (count < 90 ? 'peony' : KINDS[Math.floor(Math.random() * KINDS.length)]);
    const size = opts.size ?? 3.2;
    const life = opts.life ?? 2.2;
    const glitter = kind === 'peony' && Math.random() < 0.5 ? 1 : 0;
    const tilt = Math.random() * Math.PI;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const golden = Math.PI * (3 - Math.sqrt(5));
    const main = kind === 'pistil' ? Math.round(count * 0.72) : count;
    for (let k = 0; k < main; k += 1) {
      let dx: number;
      let dy: number;
      let dz: number;
      if (kind === 'ring') {
        const a = (k / main) * Math.PI * 2;
        const x = Math.cos(a);
        const z = Math.sin(a);
        dx = x;
        dy = z * st;
        dz = z * ct;
      } else {
        const y = 1 - ((k + 0.5) / main) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = k * golden;
        dx = r * Math.cos(th);
        dy = y;
        dz = r * Math.sin(th);
      }
      const jitter = kind === 'ring' ? 0.03 : 0.08;
      const sp = speed * (1 - jitter + Math.random() * jitter * 2) * (kind === 'willow' ? 0.75 : 1);
      const hex = kind === 'willow' ? GOLD : pal[k % 2];
      this.put(at, dx * sp, dy * sp, dz * sp, hex, {
        life: life * (kind === 'willow' ? 2.1 : 1) * (0.9 + Math.random() * 0.2),
        size: size * (kind === 'willow' ? 0.7 : kind === 'chrys' ? 0.8 : 1),
        grav: kind === 'willow' ? 1.5 : 1,
        trail: kind === 'willow' ? 2 : kind === 'chrys' ? 1 : 0,
        glitter,
        drag: kind === 'willow' ? 2.2 : 1.25,
      });
    }
    if (kind === 'pistil') {
      const inner = count - main;
      const hex = PALETTES[(PALETTES.indexOf(pal) + 2) % 6][0];
      for (let k = 0; k < inner; k += 1) {
        const y = 1 - ((k + 0.5) / inner) * 2;
        const r = Math.sqrt(1 - y * y);
        const th = k * golden;
        const sp = speed * 0.45 * (0.95 + Math.random() * 0.1);
        this.put(at, r * Math.cos(th) * sp, y * sp, r * Math.sin(th) * sp, hex, {
          life: life * 0.8,
          size: size * 0.9,
          grav: 1,
          trail: 0,
          glitter: 1,
          drag: 1.6,
        });
      }
    }
  }

  spell(center: Vector3, targets: Vector3[], palette = 0, life = 4) {
    const pal = PALETTES[palette % PALETTES.length];
    targets.forEach((tg, k) => {
      const i = this.next;
      this.next = (this.next + 1) % this.max;
      this.pos[i * 3] = center.x;
      this.pos[i * 3 + 1] = center.y;
      this.pos[i * 3 + 2] = center.z;
      this.vel[i * 3] = (tg.x - center.x) * 2.2;
      this.vel[i * 3 + 1] = (tg.y - center.y) * 2.2;
      this.vel[i * 3 + 2] = (tg.z - center.z) * 2.2;
      tmpColor.setHex(pal[k % 2]);
      this.base[i * 3] = tmpColor.r;
      this.base[i * 3 + 1] = tmpColor.g;
      this.base[i * 3 + 2] = tmpColor.b;
      this.life[i] = life;
      this.maxLife[i] = life;
      this.size[i] = 3.4;
      this.grav[i] = 0.04;
      this.trail[i] = 1;
      this.glitter[i] = 0;
      this.dragK[i] = 2.2;
    });
  }

  shape(
    center: Vector3,
    right: Vector3,
    up: Vector3,
    pts: readonly (readonly number[])[],
    scale: number,
    palette: number,
    life = 3.4,
  ) {
    const pal = PALETTES[palette % PALETTES.length];
    pts.forEach(([x, y, ci], k) => {
      const i = this.next;
      this.next = (this.next + 1) % this.max;
      const tx = right.x * x * scale + up.x * y * scale;
      const ty = right.y * x * scale + up.y * y * scale;
      const tz = right.z * x * scale + up.z * y * scale;
      this.pos[i * 3] = center.x;
      this.pos[i * 3 + 1] = center.y;
      this.pos[i * 3 + 2] = center.z;
      this.vel[i * 3] = tx * 2.2;
      this.vel[i * 3 + 1] = ty * 2.2;
      this.vel[i * 3 + 2] = tz * 2.2;
      tmpColor.setHex(pal[ci ?? k % 2]);
      this.base[i * 3] = tmpColor.r;
      this.base[i * 3 + 1] = tmpColor.g;
      this.base[i * 3 + 2] = tmpColor.b;
      const l = life * (0.9 + Math.random() * 0.2);
      this.life[i] = l;
      this.maxLife[i] = l;
      this.size[i] = 1.2;
      this.grav[i] = 0.03;
      this.trail[i] = 0;
      this.glitter[i] = 0;
      this.dragK[i] = 2.2;
    });
  }

  confetti(at: Vector3) {
    for (let p = 0; p < 6; p += 1) {
      this.burst(new Vector3(at.x, at.y + 1.5, at.z), {
        count: 60,
        speed: 6,
        size: 0.5,
        life: 2.5,
        palette: p,
      });
    }
  }

  private emitTail(i: number, long: boolean, x: number, y: number, z: number) {
    const t = this.tail;
    const j = t.next;
    t.next = (t.next + 1) % t.max;
    t.pos[j * 3] = x;
    t.pos[j * 3 + 1] = y;
    t.pos[j * 3 + 2] = z;
    t.vel[j * 3] = this.vel[i * 3] * 0.05;
    t.vel[j * 3 + 1] = this.vel[i * 3 + 1] * 0.05;
    t.vel[j * 3 + 2] = this.vel[i * 3 + 2] * 0.05;
    t.base[j * 3] = Math.min(1, this.base[i * 3] * 0.75 + 0.25);
    t.base[j * 3 + 1] = this.base[i * 3 + 1] * 0.6 + 0.12;
    t.base[j * 3 + 2] = this.base[i * 3 + 2] * 0.4;
    const l = long ? 0.9 + Math.random() * 0.5 : 0.32 + Math.random() * 0.18;
    t.life[j] = l;
    t.maxLife[j] = l;
    t.size[j] = this.size[i] * (long ? 0.5 : 0.55);
  }

  update(dt: number) {
    for (let i = 0; i < this.max; i += 1) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.maxLife[i]);
      const g = this.grav[i];
      const dg = Math.exp(-dt * this.dragK[i]);
      const px = this.pos[i * 3];
      const py = this.pos[i * 3 + 1];
      const pz = this.pos[i * 3 + 2];
      this.vel[i * 3] *= dg;
      this.vel[i * 3 + 1] = this.vel[i * 3 + 1] * dg - 11 * dt * g;
      this.vel[i * 3 + 2] *= dg;
      this.pos[i * 3] += this.vel[i * 3] * dt;
      this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt;
      this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
      const tr = this.trail[i];
      if (tr > 0 && k > 0.12) {
        const dx = this.pos[i * 3] - px;
        const dy = this.pos[i * 3 + 1] - py;
        const dz = this.pos[i * 3 + 2] - pz;
        const step = Math.sqrt(dx * dx + dy * dy + dz * dz);
        const v2 = (step / Math.max(dt, 1e-4)) ** 2;
        if (v2 > (tr > 1 ? 4 : 36)) {
          const spacing = tr > 1 ? 0.9 : 1.1;
          let acc = this.emitAcc[i] + step;
          let n = 0;
          while (acc >= spacing && n < 8) {
            acc -= spacing;
            n += 1;
            const f = step > 0 ? acc / step : 0;
            this.emitTail(
              i,
              tr > 1,
              this.pos[i * 3] - dx * f,
              this.pos[i * 3 + 1] - dy * f,
              this.pos[i * 3 + 2] - dz * f,
            );
          }
          this.emitAcc[i] = Math.min(acc, spacing);
        }
      }
      const age = 1 - k;
      const hot = Math.max(0, 1 - age / 0.12);
      let lum = Math.min(1, k / 0.35);
      if (k < 0.35 && (this.glitter[i] > 0 || k < 0.2)) lum *= Math.random() < 0.45 ? 0.15 : 1.2;
      const r = this.base[i * 3] + (1 - this.base[i * 3]) * hot;
      const gg = this.base[i * 3 + 1] + (1 - this.base[i * 3 + 1]) * hot;
      const b = this.base[i * 3 + 2] + (1 - this.base[i * 3 + 2]) * hot;
      this.col[i * 3] = r * lum;
      this.col[i * 3 + 1] = gg * lum;
      this.col[i * 3 + 2] = b * lum;
      if (this.life[i] <= 0) this.col.fill(0, i * 3, i * 3 + 3);
    }
    const t = this.tail;
    for (let j = 0; j < t.max; j += 1) {
      if (t.life[j] <= 0) continue;
      t.life[j] -= dt;
      const k = Math.max(0, t.life[j] / t.maxLife[j]);
      t.vel[j * 3 + 1] -= 3 * dt;
      t.pos[j * 3] += t.vel[j * 3] * dt;
      t.pos[j * 3 + 1] += t.vel[j * 3 + 1] * dt;
      t.pos[j * 3 + 2] += t.vel[j * 3 + 2] * dt;
      const lum = k * k * 0.9;
      t.col[j * 3] = t.base[j * 3] * lum;
      t.col[j * 3 + 1] = t.base[j * 3 + 1] * lum;
      t.col[j * 3 + 2] = t.base[j * 3 + 2] * lum;
      if (t.life[j] <= 0) t.col.fill(0, j * 3, j * 3 + 3);
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
    g.attributes.size.needsUpdate = true;
    const tg = t.points.geometry;
    tg.attributes.position.needsUpdate = true;
    tg.attributes.color.needsUpdate = true;
    tg.attributes.size.needsUpdate = true;
  }

  setPixelRatio(ratio: number) {
    (this.points.material as ShaderMaterial).uniforms.uPR.value = Math.max(2, ratio * 1.4);
  }

  dispose() {
    this.tail.points.geometry.dispose();
    this.points.geometry.dispose();
    (this.points.material as { dispose(): void }).dispose();
  }
}
