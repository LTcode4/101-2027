<template>
  <canvas ref="cv" class="deco" />
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { SHEEP, TAIWAN, YEAR } from 'src/game/fireworkShapes';

const props = withDefaults(
  defineProps<{ kind: 'sheep' | 'taiwan' | 'year'; color?: string; dot?: number }>(),
  { color: '#ffd36b', dot: 1.6 },
);
const cv = ref<HTMLCanvasElement | null>(null);
const SHEEP_COLORS = ['#fff4d6', '#ffb98a', '#ff7fa8'];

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
  const pts: [number, number, number][] =
    props.kind === 'sheep'
      ? SHEEP
      : (props.kind === 'taiwan' ? TAIWAN : YEAR).map(([x, y]) => [x, y, 0]);
  const k = (Math.min(w, h) / 2) * 0.92;
  const sx = props.kind === 'year' ? w / 2 / 1.0 : k;
  g.shadowBlur = props.dot * 2.5;
  pts.forEach(([x, y, tone]) => {
    const col = props.kind === 'sheep' ? SHEEP_COLORS[tone] : props.color;
    g.fillStyle = col;
    g.shadowColor = col;
    g.beginPath();
    g.arc(w / 2 + x * sx * 0.92, h / 2 - y * k, props.dot, 0, Math.PI * 2);
    g.fill();
  });
}
onMounted(() => requestAnimationFrame(draw));
watch(() => [props.kind, props.color], draw);
</script>

<style scoped>
.deco {
  display: block;
  pointer-events: none;
}
</style>
