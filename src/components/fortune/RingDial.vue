<template>
  <div
    class="dial"
    :style="{ width: `${size}px`, height: `${size}px` }"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up">
    <div class="spin" :style="{ transform: `rotate(${shown}deg)` }">
      <span
        v-for="(it, i) in items"
        :key="i"
        class="item"
        :class="{ on: i === current, bounce: i === current && bouncing }"
        :style="itemStyle(i)">
        <span :style="{ transform: `rotate(${-shown - i * step}deg)` }">
          <LedText
            v-if="led"
            class="led-item"
            :text="it"
            :rows="13"
            :bead="0.3"
            thin
            :panel="false"
            :glow="i === current"
            :color="i === current ? '#ffd84a' : 'rgb(214 220 255 / 88%)'" />
          <template v-else>{{ it }}</template>
        </span>
      </span>
    </div>
    <i v-if="!touched" class="ghost" :style="ghostStyle"><b /><b /><b /><b class="tip" /></i>
    <svg
      class="turn-hint"
      :class="{ dim: touched }"
      :viewBox="`0 0 ${size} ${size}`"
      aria-hidden="true">
      <defs>
        <marker
          :id="`dial-head-${uid}`"
          viewBox="0 0 10 10"
          refX="5"
          refY="5"
          markerWidth="4.2"
          markerHeight="4.2"
          orient="auto-start-reverse">
          <path d="M1 1 L9 5 L1 9 Z" fill="#ffe08a" stroke="#ffe08a" stroke-linejoin="round" />
        </marker>
        <path :id="`dial-text-${uid}`" :d="hintArcs.text" />
      </defs>
      <path
        class="arrow"
        :d="hintArcs.arrow"
        :marker-start="`url(#dial-head-${uid})`"
        :marker-end="`url(#dial-head-${uid})`" />
      <text class="label">
        <textPath :href="`#dial-text-${uid}`" startOffset="50%">{{ tr('dial.hint') }}</textPath>
      </text>
    </svg>
    <i class="pointer">▼</i>
    <div class="center"><slot /></div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { capture } from 'src/utils/capture';
import { sound } from 'src/game/sound';
import { t as tr } from 'src/i18n';
import LedText from './LedText.vue';

const props = withDefaults(
  defineProps<{
    items: string[];
    modelValue: number;
    size?: number;
    fontSize?: number;
    led?: boolean;
  }>(),
  { size: 300, fontSize: 26, led: false },
);
const emit = defineEmits<{
  'update:modelValue': [number];
  settle: [number];
  touched: [];
}>();

const step = computed(() => 360 / props.items.length);

const uid = Math.random().toString(36).slice(2, 8);
const hintArcs = computed(() => {
  const c = props.size / 2;
  const rA = c - props.fontSize * 1.95;
  const rT = rA - 15;
  const pt = (r: number, deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(c + Math.cos(a) * r).toFixed(1)} ${(c + Math.sin(a) * r).toFixed(1)}`;
  };
  return {
    arrow: `M ${pt(rA, 148)} A ${rA} ${rA} 0 0 0 ${pt(rA, 32)}`,
    text: `M ${pt(rT, 160)} A ${rT} ${rT} 0 0 0 ${pt(rT, 20)}`,
  };
});
const angle = ref(-props.modelValue * step.value);
const current = computed(
  () =>
    ((Math.round(-angle.value / step.value) % props.items.length) + props.items.length) %
    props.items.length,
);
const bouncing = ref(false);

const touched = ref(false);
const demo = ref(0);
const ghostA = ref(-30);
const ghostOn = ref(0);
const shown = computed(() => angle.value + demo.value);
const ghostStyle = computed(() => ({
  transform: `rotate(${ghostA.value}deg)`,
  opacity: ghostOn.value,
  '--r': `${props.size / 2 - 2}px`,
}));
let demoRaf = 0;
const demoT0 = performance.now();
function demoLoop(now: number) {
  if (touched.value) {
    demo.value = 0;
    return;
  }
  const PERIOD = 2600;
  const t = ((now - demoT0 + 600) % PERIOD) / PERIOD;
  const ease = (x: number) => x * x * (3 - 2 * x);
  const sweep = ease(Math.min(1, Math.max(0, (t - 0.15) / 0.4)));
  const back = ease(Math.min(1, Math.max(0, (t - 0.7) / 0.25)));
  ghostA.value = -38 + sweep * 60;
  ghostOn.value = t < 0.15 ? t / 0.15 : t < 0.55 ? 1 : Math.max(0, 1 - (t - 0.55) / 0.15);
  demo.value = sweep * step.value * 0.8 * (1 - back);
  demoRaf = requestAnimationFrame(demoLoop);
}
demoRaf = requestAnimationFrame(demoLoop);
function markTouched() {
  if (touched.value) return;
  touched.value = true;
  demo.value = 0;
  cancelAnimationFrame(demoRaf);
  emit('touched');
}
let drag = false;

watch(current, (v) => {
  sound.tick();
  emit('update:modelValue', v);
});
watch(
  () => props.modelValue,
  (v) => {
    if (v !== current.value && !drag) angle.value = -v * step.value;
  },
);

function itemStyle(i: number) {
  const r = props.size / 2 - props.fontSize * 0.9;
  return {
    transform: `rotate(${i * step.value}deg) translateY(${-r}px)`,
    fontSize: `${props.fontSize}px`,
  };
}

let lastA = 0;
let vel = 0;
let lastT = 0;
let raf = 0;
let el: HTMLElement | null = null;

function pointerAngle(e: PointerEvent) {
  const r = el!.getBoundingClientRect();
  return (
    (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) /
    Math.PI
  );
}

function down(e: PointerEvent) {
  e.stopPropagation();
  markTouched();
  el = e.currentTarget as HTMLElement;
  capture(e);
  sound.unlock();
  drag = true;
  cancelAnimationFrame(raf);
  lastA = pointerAngle(e);
  lastT = performance.now();
  vel = 0;
}

function move(e: PointerEvent) {
  if (!drag) return;
  const a = pointerAngle(e);
  let d = a - lastA;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  angle.value += d;
  const now = performance.now();
  vel = Math.max(-25, Math.min(25, (d / Math.max(1, now - lastT)) * 16));
  lastT = now;
  lastA = a;
}

function up() {
  if (!drag) return;
  drag = false;
  const tick = () => {
    vel *= 0.92;
    angle.value += vel;
    if (Math.abs(vel) > 0.25) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const target = Math.round(angle.value / step.value) * step.value;
    const snap = () => {
      angle.value += (target - angle.value) * 0.3;
      if (Math.abs(target - angle.value) > 0.2) raf = requestAnimationFrame(snap);
      else {
        angle.value = target;
        bouncing.value = true;
        setTimeout(() => {
          bouncing.value = false;
        }, 400);
        emit('settle', current.value);
      }
    };
    snap();
  };
  tick();
}

onBeforeUnmount(() => {
  cancelAnimationFrame(raf);
  cancelAnimationFrame(demoRaf);
});
</script>

<style scoped>
.dial {
  position: relative;
  outline: none;
  -webkit-tap-highlight-color: transparent;
  touch-action: none;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgb(14 8 40 / 55%) 50%,
    rgb(255 211 107 / 14%) 56%,
    rgb(14 8 40 / 78%) 72%
  );
  box-shadow: 0 0 24px rgb(14 8 40 / 70%);
  border: 2px dotted rgb(255 211 107 / 35%);
}
.spin {
  position: absolute;
  inset: 0;
}
.item {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 0;
  height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0.85;
  transition: opacity 0.15s;
}
.item > span {
  display: block;
  white-space: nowrap;
  font-weight: 900;
  transition: transform 0.05s;
}
.item.on {
  isolation: isolate;
  opacity: 1;
  color: #ffe08a;
  -webkit-text-stroke: 5px #2b1663;
  paint-order: stroke fill;
  text-shadow:
    0 2px 0 #1a0b3a,
    0 0 8px rgb(255 224 138 / 95%),
    0 0 20px rgb(255 190 60 / 80%);
}
.led-item {
  max-width: none;
  font-size: 1.15em;
}
.item.on .led-item {
  filter: drop-shadow(0 0 2px rgb(255 200 60 / 70%));
}
.item.bounce > span {
  animation: hop 0.4s ease-out;
}
@keyframes hop {
  40% {
    translate: 0 -14px;
    scale: 1.4;
  }
}
.pointer {
  position: absolute;
  left: 50%;
  top: -6px;
  transform: translateX(-50%);
  color: var(--c-gold, #ffd36b);
  font-style: normal;
  font-size: 14px;
}
.ghost {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.ghost b {
  position: absolute;
  left: 50%;
  top: 2px;
  width: 7px;
  height: 7px;
  margin-left: -3.5px;
  border-radius: 50%;
  background: #fff;
  transform-origin: 3.5px calc(var(--r, 0px));
}
.ghost b:nth-child(1) {
  opacity: 0.25;
  transform: rotate(-12deg);
}
.ghost b:nth-child(2) {
  opacity: 0.45;
  transform: rotate(-8deg);
}
.ghost b:nth-child(3) {
  opacity: 0.7;
  transform: rotate(-4deg);
}
.ghost .tip {
  transform-origin: center;
  top: -5px;
  width: 16px;
  height: 16px;
  margin-left: -8px;
  background: #fff;
  box-shadow: 0 0 12px #fff;
  animation: press 2.6s ease-in-out infinite;
}
.ghost .tip::after {
  content: '';
  position: absolute;
  inset: -8px;
  border-radius: 50%;
  border: 2px solid rgb(255 255 255 / 80%);
  animation: ripple 0.9s ease-out infinite;
}
@keyframes ripple {
  from {
    transform: scale(0.5);
    opacity: 1;
  }
  to {
    transform: scale(1.6);
    opacity: 0;
  }
}
@keyframes press {
  0%,
  100% {
    scale: 1.3;
  }
  15% {
    scale: 0.9;
  }
}
.center {
  position: absolute;
  inset: 28%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  pointer-events: none;
}
.turn-hint {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
  transition: opacity 0.4s;
}
.turn-hint.dim {
  opacity: 0.4;
}
.turn-hint .arrow {
  fill: none;
  stroke: #ffe08a;
  stroke-width: 3.2;
  stroke-linecap: round;
  stroke-dasharray: 0 7;
}
.turn-hint .label {
  fill: #ffe08a;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.18em;
  text-anchor: middle;
  -webkit-text-stroke: 0;
  paint-order: stroke;
  stroke: #12082a;
  stroke-width: 3px;
  stroke-linejoin: round;
}
</style>
