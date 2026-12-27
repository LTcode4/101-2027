<template>
  <canvas ref="cv" class="sky-lantern" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = withDefaults(
  defineProps<{
    color: string;
    text: string;
    sides?: string[];
    yaw?: number;
    step?: number;
  }>(),
  { sides: () => ['#ffc83d', '#ffc83d', '#ffc83d'], yaw: 0.45, step: 2.5 },
);

const cv = ref<HTMLCanvasElement | null>(null);
let raf = 0;
let mask: Uint8ClampedArray | null = null;
let edge: Uint8ClampedArray | null = null;
const MS = 64;

function rgb(hex: string) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256];
}
const mix = (a: number[], b: number[], t: number) =>
  a.map((v, i) => Math.round(v + (b[i] - v) * t));
const css = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;

function buildMask() {
  const c = document.createElement('canvas');
  c.width = MS;
  c.height = MS;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return;
  g.fillStyle = '#000';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${MS * 0.86}px "BiauKai","DFKai-SB","Kaiti TC","STKaiti","KaiTi",serif`;
  g.strokeStyle = '#000';
  g.lineJoin = 'round';
  g.lineWidth = MS * 0.16;
  g.strokeText(props.text, MS / 2, MS / 2 + 2);
  g.fillText(props.text, MS / 2, MS / 2 + 2);
  edge = g.getImageData(0, 0, MS, MS).data;
  g.clearRect(0, 0, MS, MS);
  g.lineWidth = MS * 0.035;
  g.strokeText(props.text, MS / 2, MS / 2 + 2);
  g.fillText(props.text, MS / 2, MS / 2 + 2);
  mask = g.getImageData(0, 0, MS, MS).data;
}
function ink(u: number, v: number) {
  if (!mask || !edge) return 0;
  const x = Math.floor(((u - 0.12) / 0.76) * MS);
  const y = Math.floor(((0.84 - v) / 0.42) * MS);
  if (x < 0 || y < 0 || x >= MS || y >= MS) return 0;
  const i = (y * MS + x) * 4 + 3;
  if (mask[i] > 110) return 2;
  return edge[i] > 110 ? 1 : 0;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const H = 2.0;
const BW = 0.56;
const TW = 0.78;
const PITCH = -0.24;
const BAMBOO = [122, 74, 32];
const WARM = [255, 246, 214];
const DARK = [26, 10, 30];

function draw(time: number) {
  const c = cv.value;
  if (!c) return;
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (c.width !== Math.round(w * dpr)) {
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
  }
  const g = c.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);

  const cell = props.step;
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const n = cols * rows;
  const zb = new Float32Array(n).fill(-1e9);
  const fid = new Int8Array(n).fill(-1);
  const fu = new Float32Array(n);
  const fv = new Float32Array(n);
  const ff = new Float32Array(n);

  const t = time / 1000;
  const yaw = props.yaw + Math.sin(t * 0.7) * 0.32;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(PITCH);
  const sp = Math.sin(PITCH);
  const S = Math.min(w / 2.2, h / 2.4);
  const ox = w / 2;
  const oy = h * 0.47;

  const splat = (
    x: number,
    y: number,
    z: number,
    f: number,
    u: number,
    v: number,
    facing: number,
  ) => {
    const x1 = x * cy + z * sy;
    const z1 = -x * sy + z * cy;
    const yc = y - H / 2;
    const y2 = yc * cp - z1 * sp;
    const z2 = yc * sp + z1 * cp;
    const col = Math.floor((ox + x1 * S) / cell);
    const row = Math.floor((oy - y2 * S) / cell);
    if (col < 0 || row < 0 || col >= cols || row >= rows) return;
    const k = row * cols + col;
    if (z2 <= zb[k]) return;
    zb[k] = z2;
    fid[k] = f;
    fu[k] = u;
    fv[k] = v;
    ff[k] = facing;
  };

  const NU = 46;
  const NV = 66;
  const slope = (TW - BW) / H;
  for (let f = 0; f < 4; f += 1) {
    const a = (f * Math.PI) / 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const nx0 = sa;
    const nz0 = ca;
    const nny = -slope;
    const nz1 = -nx0 * sy + nz0 * cy;
    const facing = (nny * sp + nz1 * cp) / Math.hypot(1, slope);
    if (facing < -0.15) continue;
    for (let iv = 0; iv <= NV; iv += 1) {
      const v = iv / NV;
      const hw = BW + (TW - BW) * v ** 0.85;
      const top = v > 0.8 ? Math.sqrt(1 - ((v - 0.8) / 0.2) ** 2) : 1;
      const bot = v < 0.1 ? Math.sqrt(1 - ((0.1 - v) / 0.1) ** 2) : 1;
      const hwv = hw * (0.72 + 0.28 * top) * (0.86 + 0.14 * bot);
      for (let iu = 0; iu <= NU; iu += 1) {
        const u = iu / NU;
        const lx = (u * 2 - 1) * hwv;
        const lz =
          hwv +
          Math.sin(Math.PI * u) * 0.2 * hwv * Math.sin(Math.PI * Math.min(1, 0.15 + v * 0.85));
        splat(lx * ca + lz * sa, v * H, -lx * sa + lz * ca, f, u, v, facing);
      }
    }
  }
  for (let i = 0; i <= 36; i += 1) {
    for (let j = 0; j <= 36; j += 1) {
      const x = (i / 36) * 2 - 1;
      const z = (j / 36) * 2 - 1;
      splat(x * BW, 0, z * BW, 4, (x + 1) / 2, (z + 1) / 2, 1);
    }
  }

  const faceCol = [props.color, ...props.sides].map(rgb);
  const flick = 0.92 + Math.sin(t * 13) * 0.05 + Math.sin(t * 29) * 0.03;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const k = row * cols + col;
      const f = fid[k];
      if (f >= 0) {
        const th = (BAYER[(row % 4) * 4 + (col % 4)] + 0.5) / 16;
        const u = fu[k];
        const v = fv[k];
        let fill: number[];
        if (f === 4) {
          const d = Math.hypot(u - 0.5, v - 0.5) * 2;
          const lum = (1.15 - d * 0.75) * flick;
          fill = lum > th + 0.35 ? WARM : lum > th ? [255, 176, 60] : [214, 96, 30];
          if (d > 0.9) fill = BAMBOO;
        } else if (v < 0.035 || (u < 0.025 && v < 0.98) || (u > 0.975 && v < 0.98)) {
          fill = v < 0.035 ? BAMBOO : mix(faceCol[f], DARK, 0.45);
        } else if (f === 0 && ink(u, v)) {
          fill = ink(u, v) === 2 ? [255, 255, 255] : [92, 40, 12];
        } else {
          const base = faceCol[f];
          const glow = 0.66 + 0.7 * (1 - v) ** 1.6 * (1 - Math.abs(u - 0.5) * 0.9);
          const lum = glow * (0.55 + 0.45 * Math.max(0, ff[k])) * flick;
          const lit = mix(base, WARM, Math.min(0.75, (1 - v) ** 2 * 0.8));
          fill = lum > th ? lit : mix(base, DARK, 0.55);
          if (lum - 0.75 > th) fill = WARM;
        }
        g.fillStyle = css(fill);
        g.fillRect(col * cell, row * cell, cell, cell);
      }
    }
  }

  const fx = ox;
  const fy = oy + (H / 2) * cp * S + cell * 2;
  const blk = cell;
  g.fillStyle = 'rgb(255,200,70)';
  g.fillRect(Math.round(fx / blk - 2) * blk, Math.round(fy / blk - 1) * blk, blk * 4, blk * 2);
  const fh = 3 + Math.round((Math.sin(t * 17) + 1) * 1.2);
  for (let i = 0; i < fh; i += 1) {
    const wdt = Math.max(1, 3 - Math.floor(i / 2));
    g.fillStyle = i < 2 ? 'rgb(255,250,225)' : 'rgb(255,170,50)';
    g.fillRect(
      Math.round(fx / blk - wdt / 2 + Math.sin(t * 9 + i) * 0.4) * blk,
      Math.round(fy / blk - 2 - i) * blk,
      blk * wdt,
      blk,
    );
  }
}

function loop(time: number) {
  draw(time);
  raf = requestAnimationFrame(loop);
}

onMounted(() => {
  buildMask();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) draw(0);
  else raf = requestAnimationFrame(loop);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<style scoped>
.sky-lantern {
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
