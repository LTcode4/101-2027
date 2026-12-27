<template>
  <div class="cb" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <div class="ball-wrap">
      <canvas ref="cv" class="ball" :class="{ seen }" />
      <div v-if="!seen && (!touched || idle)" class="rub-guide" aria-hidden="true">
        <svg class="trail" viewBox="-30 -30 60 60">
          <circle r="22" />
        </svg>
        <svg class="hand" viewBox="-3 -3 46 54">
          <g
            fill="#000"
            stroke="#000"
            stroke-width="5"
            stroke-linejoin="round"
            stroke-linecap="round">
            <rect x="14" y="3" width="10" height="28" rx="5" />
            <ellipse cx="8" cy="31" rx="5" ry="7.5" transform="rotate(-30 8 31)" />
            <rect x="7" y="21" width="29" height="23" rx="10" />
          </g>
          <g fill="#fff">
            <rect x="14" y="3" width="10" height="28" rx="5" />
            <ellipse cx="8" cy="31" rx="5" ry="7.5" transform="rotate(-30 8 31)" />
            <rect x="7" y="21" width="29" height="23" rx="10" />
          </g>
        </svg>
      </div>
    </div>
    <p v-if="!seen" class="hint" :class="{ more: idle }">
      {{ t(idle ? 'crystal.more' : 'crystal.rub') }}
    </p>
    <p v-else class="res">{{ t('crystal.seen') }}</p>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import { t } from 'src/i18n';
import { capture } from 'src/utils/capture';
import { sound } from 'src/game/sound';

const emit = defineEmits<{ done: [] }>();

const cv = ref<HTMLCanvasElement | null>(null);
const seen = ref(false);
const touched = ref(false);
const idle = ref(false);
const IDLE_MS = 1200;
let lastRub = 0;
let energy = 0;
let active = false;
let lx = 0;
let ly = 0;
let tickAt = 0;
let raf = 0;
let spin = 0;

function down(e: PointerEvent) {
  e.stopPropagation();
  if (seen.value) return;
  capture(e);
  sound.unlock();
  touched.value = true;
  lastRub = performance.now();
  active = true;
  lx = e.clientX;
  ly = e.clientY;
}
function move(e: PointerEvent) {
  if (!active || seen.value) return;
  const d = Math.hypot(e.clientX - lx, e.clientY - ly);
  lx = e.clientX;
  ly = e.clientY;
  if (d > 1) {
    lastRub = performance.now();
    idle.value = false;
  }
  energy = Math.min(1, energy + d / 900);
  spin += d * 0.004;
  tickAt += d;
  if (tickAt > 70) {
    tickAt = 0;
    sound.tick();
  }
  if (energy >= 1) {
    active = false;
    seen.value = true;
    sound.success();
    setTimeout(() => emit('done'), 1000);
  }
}
function up() {
  active = false;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const mix = (a: number[], b: number[], k: number) =>
  a.map((v, i) => Math.round(v + (b[i] - v) * k));
const css = (c: number[]) => `rgb(${c[0]},${c[1]},${c[2]})`;
const DEEP = [26, 10, 60];
const PURPLE = [122, 90, 230];
const PINK = [255, 120, 200];
const CYAN = [120, 220, 255];
const GOLD = [255, 200, 61];
const GOLD_D = [120, 72, 16];
const L = (() => {
  const v = [-0.5, -0.62, 0.6];
  const n = Math.hypot(v[0], v[1], v[2]);
  return v.map((x) => x / n);
})();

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
  const sec = time / 1000;
  if (!active && !seen.value) energy = Math.max(0, energy - 0.002);
  const e = seen.value ? 1 : energy;
  spin += 0.01 + e * 0.04;
  const cell = 2.5;
  const R = Math.min(w / 2, h * 0.42) - 2;
  const cx = w / 2;
  const cy = R + 2;
  const baseTop = cy + R * 0.8;
  const baseH = R * 0.42;
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = (col + 0.5) * cell;
      const y = (row + 0.5) * cell;
      const th = (BAYER[(row % 4) * 4 + (col % 4)] + 0.5) / 16;
      const dx = (x - cx) / R;
      const dy = (y - cy) / R;
      const d2 = dx * dx + dy * dy;
      let fill: number[] | null = null;
      if (d2 < 1) {
        const nz = Math.sqrt(1 - d2);
        const r = Math.sqrt(d2);
        const a = Math.atan2(dy, dx);
        const lam = Math.max(0, dx * L[0] + dy * L[1] + nz * L[2]);
        const swirl = Math.sin(a * 3 + r * 7 - spin * 2) * 0.5 + 0.5;
        const swirl2 = Math.sin(a * 2 - r * 5 + spin * 1.3 + sec) * 0.5 + 0.5;
        const mist = swirl * 0.6 + swirl2 * 0.4;
        const core = Math.max(0, 1 - r * 1.6) * (0.4 + e * 0.9);
        const lum = (0.18 + mist * (0.35 + e * 0.5)) * (0.35 + 0.9 * lam) + core;
        const tint = mix(mix(PURPLE, PINK, swirl2), CYAN, Math.max(0, swirl - 0.7) * 2 * e);
        fill = lum > th ? tint : mix(DEEP, [8, 4, 22], 1 - lam);
        if (core + mist * e * 0.4 > 0.9 + th * 0.5) fill = [255, 250, 255];
        const fres = (1 - nz) ** 3;
        if (fres > 0.3 + th * 0.45) fill = mix([120, 100, 200], [215, 200, 255], lam + 0.2);
        const spec = lam ** 26;
        if (spec > th * 0.8) fill = [255, 255, 255];
      } else if (y > baseTop && y < baseTop + baseH) {
        const by = (y - baseTop) / baseH;
        const half = R * (0.55 + by * 0.35);
        const u = (x - cx) / half;
        if (Math.abs(u) < 1) {
          const nzc = Math.sqrt(1 - u * u);
          const lit = Math.max(0, u * L[0] + nzc * L[2]) * 1.1 - by * 0.15;
          fill = lit > th ? GOLD : GOLD_D;
          if (by < 0.14) fill = mix(GOLD, [255, 255, 255], 0.45);
          else if (by < 0.4 && Math.abs(u) < 0.75 && th > 0.35) fill = [60, 34, 10];
        }
      }
      if (fill) {
        g.fillStyle = css(fill);
        g.fillRect(col * cell, row * cell, cell, cell);
      }
    }
  }
  const n = 24;
  for (let i = 0; i < Math.round(n * e); i += 1) {
    const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
    g.fillStyle = css(GOLD);
    g.fillRect(
      Math.round((cx + Math.cos(ang) * (R + 5)) / cell) * cell,
      Math.round((cy + Math.sin(ang) * (R + 5)) / cell) * cell,
      cell,
      cell,
    );
  }
}

function loop(time: number) {
  if (touched.value && !seen.value && performance.now() - lastRub > IDLE_MS) idle.value = true;
  draw(time);
  raf = requestAnimationFrame(loop);
}
onMounted(() => {
  raf = requestAnimationFrame(loop);
});
onBeforeUnmount(() => cancelAnimationFrame(raf));
</script>

<style scoped>
.cb {
  display: flex;
  flex-direction: column;
  align-items: center;
  touch-action: none;
  cursor: grab;
}
.ball-wrap {
  animation: ball-pop 0.9s cubic-bezier(0.25, 1.6, 0.45, 1) both;
  transform-origin: 50% 90%;
}
.cb .hint {
  animation: hint-in 0.4s 0.7s ease-out both;
}
@keyframes ball-pop {
  0% {
    transform: scale(0.1, 0.05);
    opacity: 0;
  }
  35% {
    transform: scale(1.18, 0.86) translateY(-6px);
    opacity: 1;
  }
  55% {
    transform: scale(0.92, 1.1) translateY(-14px);
  }
  75% {
    transform: scale(1.04, 0.97);
  }
  100% {
    transform: none;
  }
}
@keyframes hint-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .ball-wrap,
  .cb .hint {
    animation: none;
  }
}
.ball-wrap {
  position: relative;
}
.rub-guide {
  position: absolute;
  left: 50%;
  top: 44%;
  width: 0;
  height: 0;
  pointer-events: none;
}
.rub-guide .trail {
  position: absolute;
  left: -34px;
  top: -34px;
  width: 68px;
  height: 68px;
  fill: none;
  stroke: #ffd84a;
  stroke-width: 2.4;
  stroke-dasharray: 0.1 6;
  stroke-linecap: round;
  stroke-linejoin: round;
  opacity: 0.9;
  animation: trail-spin 1.6s linear infinite;
}
.rub-guide .hand {
  position: absolute;
  left: -6px;
  top: -4px;
  width: 34px;
  height: 40px;
  filter: drop-shadow(0 2px 3px rgb(0 0 0 / 50%));
  animation: rub 1.6s linear infinite;
}
@keyframes rub {
  0% {
    transform: translate(16px, 0);
  }
  25% {
    transform: translate(0, 16px);
  }
  50% {
    transform: translate(-16px, 0);
  }
  75% {
    transform: translate(0, -16px);
  }
  100% {
    transform: translate(16px, 0);
  }
}
@keyframes trail-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .cb .hint.more,
  .rub-guide .hand,
  .rub-guide .trail {
    animation: none;
  }
}
.ball {
  width: 116px;
  height: 128px;
  filter: drop-shadow(0 0 10px rgb(160 120 255 / 70%));
  transition: filter 0.3s;
}
.ball.seen {
  filter: drop-shadow(0 0 22px rgb(255 230 160 / 95%)) brightness(1.2);
}
.hint {
  margin-top: 2px;
  font-weight: 900;
  font-size: 0.95rem;
  color: #ffd84a;
  text-shadow: var(--cute-shadow);
  white-space: nowrap;
}
.cb .hint.more {
  animation: hint-more 0.7s ease-in-out infinite alternate;
}
@keyframes hint-more {
  to {
    transform: scale(1.12);
  }
}
.res {
  margin-top: 2px;
  font-size: 1.2rem;
  font-weight: 900;
  color: #fff3c4;
  -webkit-text-stroke: 5px #2b1663;
  paint-order: stroke fill;
  text-shadow: 0 0 10px rgb(255 216 74 / 90%);
  white-space: nowrap;
  animation: seen-pop 0.4s cubic-bezier(0.3, 1.6, 0.5, 1);
}
@keyframes seen-pop {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
}
</style>
