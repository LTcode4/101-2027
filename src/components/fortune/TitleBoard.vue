<template>
  <div class="title-board">
    <h1 class="title" :class="{ latin }" :aria-label="text.replace('|', ' ')">
      <span v-for="(row, r) in rows" :key="r" class="title-row">
        <span
          v-for="g in row"
          :key="g.i"
          class="title-char"
          :style="{ width: `${g.w}em`, animationDelay: `${0.2 + g.i * 0.1}s` }">
          <svg
            class="char-body"
            :viewBox="`0 -16 ${g.w * 100} 128`"
            aria-hidden="true"
            :style="{ animationDelay: `${1 + g.i * 0.18}s` }">
            <defs>
              <linearGradient :id="`tb-gold-${g.i}`" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stop-color="#fff7c2" />
                <stop offset="0.5" stop-color="#ffe45c" />
                <stop offset="1" stop-color="#ffc21a" />
              </linearGradient>
              <linearGradient
                :id="`tb-shine-${g.i}`"
                gradientUnits="userSpaceOnUse"
                :x1="-g.off"
                y1="0"
                :x2="-g.off + rowW[r]"
                :y2="rowW[r] * 0.3">
                <stop offset="0.36" stop-color="#fff" stop-opacity="0" />
                <stop offset="0.45" stop-color="#fff" stop-opacity="1" />
                <stop offset="0.55" stop-color="#fff" stop-opacity="1" />
                <stop offset="0.64" stop-color="#fff" stop-opacity="0" />
                <animateTransform
                  attributeName="gradientTransform"
                  type="translate"
                  :values="`${-rowW[r] * 0.7} 0; ${rowW[r] * 0.7} 0; ${rowW[r] * 0.7} 0`"
                  keyTimes="0; 0.4; 1"
                  dur="3.6s"
                  begin="1.4s"
                  repeatCount="indefinite" />
              </linearGradient>
            </defs>
            <text class="t-shadow" :x="g.w * 50" y="95">{{ g.ch }}</text>
            <text class="t-main" :x="g.w * 50" y="88" :fill="`url(#tb-gold-${g.i})`">
              {{ g.ch }}
            </text>
            <text class="t-shine" :x="g.w * 50" y="88" :fill="`url(#tb-shine-${g.i})`">
              {{ g.ch }}
            </text>
          </svg>
          <span
            v-if="spark(g.i)"
            class="spark"
            :style="{
              left: `${spark(g.i)!.x * g.w}em`,
              top: `${spark(g.i)!.y}em`,
              '--delay': `${spark(g.i)!.delay}s`,
            }">
            <i class="trail" />
            <i
              v-for="k in 8"
              :key="k"
              class="ember"
              :style="{ '--a': `${k * 45}deg`, '--c': k % 2 ? '#ffe08a' : '#ff8fb8' }" />
          </span>
        </span>
      </span>
    </h1>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ text: string }>();

const LATIN_WIDTH: Record<string, number> = { I: 0.44, L: 0.64, M: 0.9, W: 0.95, ' ': 0.3 };
const latin = computed(() => /^[\x20-\x7e]+$/.test(props.text));
const rows = computed(() => {
  let i = 0;
  let words = [props.text];
  if (props.text.includes('|')) words = props.text.split('|');
  else if (latin.value) words = props.text.split(/\s+/);
  return words.map((w) => {
    let off = 0;
    return Array.from(w).map((ch) => {
      const cw = latin.value ? LATIN_WIDTH[ch] ?? 0.76 : 1.06;
      const g = { ch, w: cw, i, off };
      off += cw * 100 + 4;
      i += 1;
      return g;
    });
  });
});
const rowW = computed(() =>
  rows.value.map((row) => row.reduce((x, g) => x + g.w * 100 + 4, 0) - 4),
);

function spark(i: number) {
  if (latin.value && i % 2) return null;
  const X = [0.5, 0.32, 0.68, 0.42, 0.6];
  const Y = [0.18, 0.12, 0.22, 0.15, 0.1];
  return { x: X[i % X.length], y: Y[i % Y.length], delay: 1.4 + ((i * 0.7) % 3.6) };
}
</script>

<style scoped>
.title-board {
  position: relative;
  display: inline-block;
  padding-top: 24px;
}
.title {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.02em;
  margin: 0;
  font-size: 3.1rem;
  line-height: 1;
}
.title.latin {
  font-size: 2.5rem;
}
.title-row {
  display: flex;
  gap: 0.04em;
}
.title-char {
  position: relative;
  display: block;
  height: 1.28em;
  animation: pop-in 0.6s cubic-bezier(0.3, 1.8, 0.5, 1) both;
}
.char-body {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
  filter: drop-shadow(0 0 6px rgb(255 226 90 / 55%));
}
.spark {
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
}
.trail {
  position: absolute;
  left: -0.025em;
  bottom: 0;
  width: 0.05em;
  height: 0;
  border-radius: 0.05em;
  background: linear-gradient(to top, rgb(255 224 138 / 0%), #fff6cf);
  box-shadow: 0 0 6px #ffd36b;
  animation: trail 3.6s var(--delay) ease-out infinite;
}
.ember {
  position: absolute;
  left: -0.04em;
  top: -0.5em;
  width: 0.08em;
  height: 0.08em;
  border-radius: 50%;
  background: var(--c);
  box-shadow: 0 0 6px var(--c);
  opacity: 0;
  animation: ember 3.6s var(--delay) ease-out infinite;
}
.title-char text {
  font-family: 'Huninn', 'Noto Sans TC', sans-serif;
  font-size: 100px;
  font-weight: 400;
  text-anchor: middle;
  stroke-linejoin: round;
  paint-order: stroke;
}
.t-main {
  stroke: #2b1663;
  stroke-width: 11px;
}
.t-shine {
  stroke: none;
  filter: drop-shadow(0 0 3px rgb(255 255 255 / 80%));
}
.t-shadow {
  fill: #120733;
  stroke: #120733;
  stroke-width: 11px;
}
@keyframes trail {
  0% {
    height: 0;
    opacity: 1;
    transform: translateY(0);
  }
  22% {
    height: 0.4em;
    opacity: 1;
    transform: translateY(0);
  }
  30% {
    height: 0.1em;
    opacity: 0;
    transform: translateY(-0.4em);
  }
  100% {
    height: 0;
    opacity: 0;
  }
}
@keyframes ember {
  0%,
  24% {
    opacity: 0;
    transform: rotate(var(--a)) translateY(0) scale(0.4);
  }
  28% {
    opacity: 1;
    transform: rotate(var(--a)) translateY(-0.06em) scale(1.2);
  }
  55% {
    opacity: 0;
    transform: rotate(var(--a)) translateY(-0.32em) scale(0.6);
  }
  100% {
    opacity: 0;
  }
}
@keyframes pop-in {
  from {
    opacity: 0;
    transform: scale(0.3) translateY(30%);
  }
}
@media (prefers-reduced-motion: reduce) {
  .title-char,
  .trail,
  .ember {
    animation: none;
  }
}
</style>
