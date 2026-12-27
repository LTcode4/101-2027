<template>
  <div ref="root" class="grid">
    <button
      v-for="b in 12"
      :key="b"
      :ref="(el) => (cells[b - 1] = el as HTMLElement)"
      class="cell"
      :class="{
        shown: isShown(b - 1),
        sel: selected === b - 1,
        tri: tri.includes(b - 1) && selected !== b - 1,
        liu: liu && liu.ming === b - 1,
      }"
      :style="cellPos(b - 1)"
      @click="tap(b - 1)">
      <span class="card">
        <span class="face back" aria-hidden="true">
          <svg class="deco" viewBox="0 0 60 84" preserveAspectRatio="none">
            <circle cx="30" cy="42" r="21" class="dots ring" />
            <path class="star" d="M30 8l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
            <path class="star" d="M30 68l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
            <circle
              v-for="k in 4"
              :key="k"
              :cx="k % 2 ? 9 : 51"
              :cy="k < 3 ? 10 : 74"
              r="1.6"
              class="dot" />
          </svg>
          <img class="moon-img" :src="moonSrc(b - 1)" alt="" />
        </span>
        <span class="face front">
          <template v-if="chart">
            <p class="pname">
              {{ palaceName(chart.palaces[b - 1].name) }}
              <b v-if="chart.palaces[b - 1].isBody" class="body">{{ t('chart.body') }}</b>
            </p>
            <p class="stars">
              <span
                v-for="s in majors(b - 1)"
                :key="s.name"
                class="star"
                @pointerdown="hold(s.name, $event)"
                @pointerup="release"
                @pointerleave="release"
                >{{ starName(s.name)
                }}<i v-if="s.hua" :class="`hua h-${s.hua}`">{{ huaName(s.hua) }}</i
                ><i v-if="liuHua(s.name)" class="hua liu-hua">{{
                  huaName(liuHua(s.name) as Hua)
                }}</i></span
              >
              <span v-if="!majors(b - 1).length" class="empty">{{ t('chart.empty') }}</span>
            </p>
            <p class="minor">
              <i v-for="s in good(b - 1)" :key="s" class="g">●</i
              ><i v-for="s in bad(b - 1)" :key="s" class="r">●</i>
            </p>
            <p class="decade">
              {{ chart.palaces[b - 1].decade[0] }}–{{ chart.palaces[b - 1].decade[1] }}
            </p>
          </template>
        </span>
      </span>
    </button>
    <svg v-if="selected !== null" class="lines" viewBox="0 0 400 400" preserveAspectRatio="none">
      <polygon :points="triPoints" />
      <line v-bind="oppLine" />
    </svg>
    <div class="middle"><slot /></div>
  </div>
</template>

<script setup lang="ts">
import { t } from 'src/i18n';
import { huaName, palaceName, starName } from 'src/fortune/texts';
import { computed, ref } from 'vue';
import type { Chart, Hua, YearFortune } from 'src/fortune/ziwei';
import { sanfang } from 'src/fortune/ziwei';
import { moonImage } from 'src/fortune/moonArt';

const props = defineProps<{
  chart: Chart | null;
  revealed?: number[] | null;
  selected?: number | null;
  liu?: YearFortune | null;
}>();
const emit = defineEmits<{ select: [number]; star: [string] }>();

const root = ref<HTMLElement | null>(null);
const cells: HTMLElement[] = [];

const LAYOUT: [number, number][] = [
  [3, 2],
  [3, 1],
  [3, 0],
  [2, 0],
  [1, 0],
  [0, 0],
  [0, 1],
  [0, 2],
  [0, 3],
  [1, 3],
  [2, 3],
  [3, 3],
];
const cellPos = (b: number) => ({ gridRow: LAYOUT[b][0] + 1, gridColumn: LAYOUT[b][1] + 1 });
const center = (b: number) => `${LAYOUT[b][1] * 100 + 50},${LAYOUT[b][0] * 100 + 50}`;

const moonSrc = (b: number) => moonImage(56, ((b + 0.5) / 12 + 0.5) % 1);

const isShown = (b: number) => !props.revealed || props.revealed.includes(b);
const majors = (b: number) => props.chart!.palaces[b].stars.filter((s) => s.major);
const good = (b: number) =>
  props.chart!.palaces[b].stars.filter((s) => s.tone === 'good').map((s) => s.name);
const bad = (b: number) =>
  props.chart!.palaces[b].stars.filter((s) => s.tone === 'bad').map((s) => s.name);
const liuHua = (name: string) => props.liu?.hua.find((h) => h.star === name)?.hua ?? '';

const tri = computed(() =>
  props.selected === null || props.selected === undefined ? [] : sanfang(props.selected),
);
const triPoints = computed(() => {
  const [b, , c, d] = tri.value;
  return [b, c, d].map(center).join(' ');
});
const oppLine = computed(() => {
  const [b, o] = tri.value;
  const [x1, y1] = center(b).split(',');
  const [x2, y2] = center(o).split(',');
  return { x1, y1, x2, y2 };
});

function tap(b: number) {
  if (!isShown(b)) return;
  emit('select', b);
}

let timer = 0;
function hold(name: string, e: PointerEvent) {
  e.stopPropagation();
  clearTimeout(timer);
  timer = window.setTimeout(() => emit('star', name), 420);
}
function release() {
  clearTimeout(timer);
}

function cellCenter(b: number) {
  const r = cells[b]?.getBoundingClientRect();
  return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null;
}
defineExpose({ cellCenter });
</script>

<style scoped>
.grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  grid-template-rows: repeat(4, 1fr);
  gap: 3px;
  aspect-ratio: 1;
  width: 100%;
}
.cell {
  position: relative;
  padding: 0;
  border-radius: 8px;
  perspective: 600px;
  color: #fff;
  transition: transform 0.2s;
}
.card {
  position: absolute;
  inset: 0;
  display: block;
  transform-style: preserve-3d;
  transform: rotateY(180deg);
  transition: transform 0.55s cubic-bezier(0.3, 1.25, 0.5, 1);
}
.cell.shown .card {
  transform: none;
}
.face {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: 8px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
}
.front {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 5px 6px;
  text-align: left;
  background: linear-gradient(160deg, #1d1c26, #0b0a12 70%);
  border: 1.5px solid #ffd84a;
  box-shadow:
    inset 0 0 0 2px #0b0a12,
    inset 0 0 0 3px rgb(255 255 255 / 28%),
    0 3px 0 #000;
  text-shadow: 0 1px 2px #000;
}
.back {
  transform: rotateY(180deg);
  display: grid;
  place-items: center;
  background:
    linear-gradient(120deg, transparent 35%, rgb(255 255 255 / 14%) 45%, transparent 55%),
    radial-gradient(circle, rgb(255 255 255 / 13%) 30%, transparent 34%) 0 0 / 6px 6px,
    linear-gradient(160deg, #24232e, #0b0a12 70%);
  border: 1.5px solid #ffd84a;
  box-shadow:
    inset 0 0 0 3px #0b0a12,
    inset 0 0 0 4px rgb(255 216 74 / 75%),
    0 3px 0 #000;
}
.back .deco {
  position: absolute;
  inset: 6%;
  width: 88%;
  height: 88%;
}
.back .moon-img {
  position: relative;
  width: 58%;
  aspect-ratio: 1;
  filter: drop-shadow(0 0 6px rgb(255 240 190 / 55%));
}
.back .ring.dots {
  fill: none;
  stroke: #fff4d6;
  stroke-width: 1.6;
  stroke-dasharray: 0.1 3.2;
  stroke-linecap: round;
}
.back .star,
.back .dot {
  fill: #ffd84a;
}
.cell.sel {
  transform: scale(1.06);
  z-index: 2;
}
.cell.sel .front {
  border-color: #ffd84a;
  box-shadow:
    inset 0 0 0 2px #0b0a12,
    inset 0 0 0 3px #ffd84a,
    0 0 14px rgb(255 216 74 / 70%);
}
.cell.tri .front {
  border-color: #ffd84a;
}
.cell.liu .front::after {
  content: '2027';
  position: absolute;
  right: 3px;
  top: 2px;
  font-size: 0.5rem;
  font-weight: 900;
  color: #fff;
}
.cell.liu .front {
  box-shadow:
    inset 0 0 0 2px #0b0a12,
    inset 0 0 0 3px #fff,
    0 3px 0 #000;
}
.pname {
  line-height: 1.2;
  font-size: 0.72rem;
  font-weight: 900;
  color: #fff;
  white-space: nowrap;
}
.body {
  margin-left: 2px;
  padding: 0 2px;
  border-radius: 3px;
  background: #fff4d6;
  color: #0b0a12;
  -webkit-text-stroke: 0;
  font-size: 0.5rem;
}
.stars {
  margin-top: 2px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  height: 2.3em;
  font-size: 0.92rem;
  font-weight: 900;
  line-height: 1.15;
  color: #ffd84a;
  white-space: nowrap;
}
.star {
  position: relative;
  display: flex;
  align-items: center;
  touch-action: none;
}
.empty {
  color: rgb(255 255 255 / 90%);
  font-size: 0.72rem;
}
.hua {
  margin-left: 2px;
  padding: 0 2px;
  border-radius: 3px;
  font-style: normal;
  font-size: 0.62rem;
  font-weight: 900;
  line-height: 1.3;
  -webkit-text-stroke: 0;
  color: #000;
  text-shadow: none;
}
.h-祿 {
  background: #6dffb0;
}
.h-權 {
  background: #ffd36b;
}
.h-科 {
  background: #7fc4ff;
}
.h-忌 {
  background: #ff6b6b;
}
.liu-hua {
  background: #ff6fb5;
  color: #fff;
}
.minor {
  height: 0.6rem;
  font-size: 0.4rem;
  line-height: 0.6rem;
  letter-spacing: 1px;
}
.minor .g {
  color: #6dffb0;
  font-style: normal;
}
.minor .r {
  color: #ff6b6b;
  font-style: normal;
}
.decade {
  position: absolute;
  left: 4px;
  bottom: 2px;
  font-size: 0.62rem;
  font-weight: 900;
  color: rgb(255 255 255 / 90%);
}
.lines {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.lines polygon,
.lines line {
  fill: rgb(255 211 107 / 8%);
  stroke: #ffd36b;
  stroke-width: 2;
  stroke-dasharray: 4 5;
  animation: dash 1s linear infinite;
}
@keyframes dash {
  to {
    stroke-dashoffset: -18;
  }
}
.middle {
  grid-row: 2 / 4;
  grid-column: 2 / 4;
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 4px;
  text-align: center;
  border-radius: 12px;
  background: radial-gradient(ellipse at center, rgb(11 10 18 / 88%) 55%, rgb(11 10 18 / 55%));
  text-shadow: 0 1px 2px #000;
}
@keyframes pop {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
}
</style>
