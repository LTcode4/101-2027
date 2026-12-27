<template>
  <svg
    :key="text"
    class="led-text"
    :viewBox="`0 0 ${m.cols} ${m.rows}`"
    :style="{ width: `${(m.cols / m.rows) * 1.0}em` }"
    role="img"
    :aria-label="text">
    <g v-if="panel" class="off">
      <template v-for="(row, y) in m.grid" :key="y">
        <circle v-for="(on, x) in row" v-show="!on" :key="x" :cx="x + 0.5" :cy="y + 0.5" r="0.3" />
      </template>
    </g>
    <defs v-if="glow">
      <radialGradient :id="`led-halo-${uid}`">
        <stop offset="0%" :stop-color="color" stop-opacity="0.85" />
        <stop offset="45%" :stop-color="color" stop-opacity="0.35" />
        <stop offset="100%" :stop-color="color" stop-opacity="0" />
      </radialGradient>
    </defs>
    <g v-if="glow" class="halo">
      <template v-for="(row, y) in m.grid" :key="y">
        <template v-for="(on, x) in row" :key="x">
          <circle
            v-if="on"
            :cx="x + 0.5"
            :cy="y + 0.5"
            :r="bead * 2.4"
            :fill="`url(#led-halo-${uid})`" />
        </template>
      </template>
    </g>
    <g class="on" :class="{ lit: glow }" :style="{ '--c': color }">
      <template v-for="(row, y) in m.grid" :key="y">
        <template v-for="(on, x) in row" :key="x">
          <g v-if="on" :style="{ animationDelay: `${x * 18}ms` }">
            <circle :cx="x + 0.5" :cy="y + 0.5" :r="bead" :fill="color" />
            <circle
              :cx="x + 0.5 - bead * 0.29"
              :cy="y + 0.5 - bead * 0.33"
              :r="bead * 0.33"
              fill="#fff"
              opacity="0.75" />
          </g>
        </template>
      </template>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    text: string;
    color?: string;
    rows?: number;
    panel?: boolean;
    glow?: boolean;
    bead?: number;
    thin?: boolean;
  }>(),
  { color: '#ffc94a', rows: 14, panel: true, glow: false, bead: 0.42, thin: false },
);

interface Matrix {
  rows: number;
  cols: number;
  grid: boolean[][];
}

const SS = 8;
const uid = Math.random().toString(36).slice(2, 8);
const cache = new Map<string, Matrix>();
let ctx: CanvasRenderingContext2D | null = null;

function sample(text: string, rows: number, thin = false): Matrix {
  const key = `${text}|${rows}|${thin}`;
  const hit = cache.get(key);
  if (hit) return hit;
  if (!ctx) {
    ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  }
  const empty = { rows, cols: 1, grid: [] };
  if (!ctx) return empty;
  const H = rows * SS;
  const weight = thin ? 500 : rows >= 16 ? 600 : 900;
  const font = `${weight} ${H * 0.86}px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif`;
  ctx.font = font;
  const cols = Math.max(1, Math.ceil(ctx.measureText(text).width / SS) + 1);
  const W = cols * SS;
  ctx.canvas.width = W;
  ctx.canvas.height = H;
  ctx.font = font;
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, W / 2, H / 2 + H * 0.04);
  ctx.strokeStyle = '#fff';
  ctx.lineJoin = 'round';
  ctx.lineWidth = H * (thin ? 0.012 : rows >= 16 ? 0.035 : 0.06);
  ctx.strokeText(text, W / 2, H / 2 + H * 0.04);
  const { data } = ctx.getImageData(0, 0, W, H);
  const grid: boolean[][] = [];
  for (let gy = 0; gy < rows; gy += 1) {
    const row: boolean[] = [];
    for (let gx = 0; gx < cols; gx += 1) {
      let sum = 0;
      for (let y = gy * SS; y < (gy + 1) * SS; y += 1) {
        for (let x = gx * SS; x < (gx + 1) * SS; x += 1) sum += data[(y * W + x) * 4 + 3];
      }
      row.push(sum / (SS * SS * 255) > 0.32);
    }
    grid.push(row);
  }
  const m = { rows, cols, grid };
  cache.set(key, m);
  return m;
}

const m = computed(() => sample(props.text, props.rows, props.thin));
</script>

<style scoped>
.led-text {
  display: inline-block;
  height: auto;
  max-width: 100%;
  vertical-align: middle;
  overflow: visible;
}
.off circle {
  fill: rgb(255 255 255 / 9%);
}
.on {
  filter: drop-shadow(0 0 0.25px var(--c));
}
.on > g {
  animation: led-on 0.28s steps(2) both;
}
.halo {
  mix-blend-mode: screen;
  animation: led-breathe 1.6s ease-in-out infinite;
}
.lit circle:first-child {
  filter: brightness(1.15);
}
@keyframes led-breathe {
  0%,
  100% {
    opacity: 0.8;
  }
  50% {
    opacity: 1;
  }
}
@keyframes led-on {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .on > g {
    animation: none;
  }
}
</style>
