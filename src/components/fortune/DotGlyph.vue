<template>
  <svg class="dot-glyph" viewBox="0 0 100 100" aria-hidden="true" :class="{ twinkle, float }">
    <defs>
      <radialGradient id="bead-hl" cx="35%" cy="30%" r="65%">
        <stop offset="0%" stop-color="#fff" stop-opacity="0.95" />
        <stop offset="35%" stop-color="#fff" stop-opacity="0.25" />
        <stop offset="100%" stop-color="#000" stop-opacity="0.35" />
      </radialGradient>
    </defs>
    <g class="shadow">
      <circle v-for="(d, i) in dots" :key="i" :cx="d.x + depth" :cy="d.y + depth * 1.3" :r="d.r" />
    </g>
    <g>
      <circle
        v-for="(d, i) in dots"
        :key="i"
        :cx="d.x"
        :cy="d.y"
        :r="d.r"
        :fill="color"
        :style="twinkle ? { animationDelay: `${d.t}s` } : undefined" />
    </g>
    <g>
      <circle v-for="(d, i) in dots" :key="i" :cx="d.x" :cy="d.y" :r="d.r" fill="url(#bead-hl)" />
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    char: string;
    color?: string;
    grid?: number;
    twinkle?: boolean;
    float?: boolean;
  }>(),
  { color: '#ffd36b', grid: 14, twinkle: false, float: false },
);

interface Dot {
  x: number;
  y: number;
  r: number;
  t: number;
}

const cache = new Map<string, Dot[]>();
const RES = 96;
let ctx: CanvasRenderingContext2D | null = null;

function sample(char: string, grid: number): Dot[] {
  const key = `${char}|${grid}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (!ctx) {
    const c = document.createElement('canvas');
    c.width = RES;
    c.height = RES;
    ctx = c.getContext('2d', { willReadFrequently: true });
  }
  if (!ctx) return [];
  ctx.clearRect(0, 0, RES, RES);
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const size = char.length > 1 ? RES * 0.5 : RES * 0.86;
  const weight = grid >= 20 ? 500 : 900;
  ctx.font = `${weight} ${size}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`;
  ctx.fillText(char, RES / 2, RES / 2 + RES * 0.04);
  ctx.strokeStyle = '#fff';
  ctx.lineJoin = 'round';
  ctx.lineWidth = size * (grid >= 20 ? 0.035 : 0.06);
  ctx.strokeText(char, RES / 2, RES / 2 + RES * 0.04);
  const { data } = ctx.getImageData(0, 0, RES, RES);
  const cell = RES / grid;
  const out: Dot[] = [];
  for (let gy = 0; gy < grid; gy += 1) {
    for (let gx = 0; gx < grid; gx += 1) {
      let sum = 0;
      let n = 0;
      for (let y = Math.floor(gy * cell); y < (gy + 1) * cell; y += 1) {
        for (let x = Math.floor(gx * cell); x < (gx + 1) * cell; x += 1) {
          sum += data[(y * RES + x) * 4 + 3];
          n += 1;
        }
      }
      const v = sum / n / 255;
      if (v < (grid >= 20 ? 0.35 : 0.2)) continue;
      const step = 100 / grid;
      out.push({
        x: (gx + 0.5) * step,
        y: (gy + 0.5) * step,
        r: step * 0.42 * Math.min(1, 0.5 + v * 0.5),
        t: ((gx * 7 + gy * 13) % 17) / 10,
      });
    }
  }
  cache.set(key, out);
  return out;
}

const dots = computed(() => sample(props.char, props.grid));
const depth = computed(() => Math.max(1.2, 30 / props.grid));
</script>

<style scoped>
.dot-glyph {
  display: inline-block;
  width: 1em;
  height: 1em;
  vertical-align: -0.15em;
  overflow: visible;
}
.shadow circle {
  fill: rgb(20 8 45 / 75%);
}
.float {
  animation: float3d 3.2s ease-in-out infinite;
  transform-style: preserve-3d;
}
@keyframes float3d {
  0%,
  100% {
    transform: perspective(240px) rotateY(-14deg) rotateX(6deg) translateY(0);
  }
  50% {
    transform: perspective(240px) rotateY(14deg) rotateX(-4deg) translateY(-3px);
  }
}
.twinkle g:nth-of-type(2) circle {
  animation: tw 1.6s ease-in-out infinite alternate;
}
@keyframes tw {
  to {
    opacity: 0.55;
  }
}
</style>
