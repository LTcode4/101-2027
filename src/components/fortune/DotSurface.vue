<template>
  <canvas ref="cv" class="dot-surface" aria-hidden="true" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    color?: string;
    step?: number;
  }>(),
  { color: '#e8413c', step: 2 },
);

const cv = ref<HTMLCanvasElement | null>(null);
let ro: ResizeObserver | null = null;

function rgb(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(
    h.length === 3
      ? h
          .split('')
          .map((c) => c + c)
          .join('')
      : h,
    16,
  );
  return [Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256];
}
const mix = (a: number[], b: number[], t: number) =>
  a.map((v, i) => Math.round(v + (b[i] - v) * t));

function draw() {
  const c = cv.value;
  if (!c) return;
  const w = c.clientWidth;
  const h = c.clientHeight;
  if (!w || !h) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * dpr);
  c.height = Math.round(h * dpr);
  const g = c.getContext('2d');
  if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, w, h);
  const base = rgb(props.color);
  const deep = mix(base, [10, 6, 24], 0.72);
  const white = [255, 255, 255];
  const r = Math.min(w, h) / 2;
  const x0 = r;
  const x1 = w - r;
  const cy = h / 2;
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const L = [-0.45, -0.6, 0.66];
  const cell = props.step;
  const ink = `rgb(${base.join(',')})`;
  const dark = `rgb(${deep.join(',')})`;
  const hi = `rgb(${white.join(',')})`;
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = (col + 0.5) * cell;
      const y = (row + 0.5) * cell;
      const nx0 = Math.min(x1, Math.max(x0, x));
      const dx = (x - nx0) / r;
      const dy = (y - cy) / r;
      const d2 = dx * dx + dy * dy;
      if (d2 < 1) {
        const nz = Math.sqrt(1 - d2);
        const lambert = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
        const lit = 0.38 + lambert * 0.7;
        const t = (BAYER[(row % 4) * 4 + (col % 4)] + 0.5) / 16;
        const spec = lambert ** 10;
        let fill = lit > t ? ink : dark;
        if (spec * 0.9 > t) fill = hi;
        g.fillStyle = fill;
        g.fillRect(col * cell, row * cell, cell, cell);
      }
    }
  }
}

onMounted(() => {
  draw();
  if (cv.value && 'ResizeObserver' in window) {
    ro = new ResizeObserver(() => draw());
    ro.observe(cv.value);
  }
});
watch(() => props.color, draw);
onBeforeUnmount(() => ro?.disconnect());
</script>

<style scoped>
.dot-surface {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  z-index: -1;
  pointer-events: none;
}
</style>
