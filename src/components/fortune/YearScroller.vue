<template>
  <div class="drum" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <div class="window">
      <div
        v-for="k in 7"
        :key="k"
        class="row"
        :class="{ on: k === 4 }"
        :style="{
          transform: `translateY(${(k - 4) * H + frac}px)`,
          opacity: 1 - Math.abs(k - 4) * 0.27,
        }">
        {{ yearAt(k - 4) }}
      </div>
    </div>
    <i class="band" />
    <i class="pointer l">▶</i>
    <i class="pointer r">◀</i>
    <div class="hint" :class="{ dim: touched }" aria-hidden="true">
      <svg viewBox="0 0 30 200">
        <defs>
          <marker
            :id="`yh-${uid}`"
            viewBox="0 0 10 10"
            refX="5"
            refY="5"
            markerWidth="4.2"
            markerHeight="4.2"
            orient="auto-start-reverse">
            <path d="M1 1 L9 5 L1 9 Z" fill="#ffe08a" stroke="#ffe08a" stroke-linejoin="round" />
          </marker>
        </defs>
        <path
          class="arrow"
          d="M 8 18 Q 28 100 8 182"
          :marker-start="`url(#yh-${uid})`"
          :marker-end="`url(#yh-${uid})`" />
      </svg>
      <span class="label">{{ t('year.hint') }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { capture } from 'src/utils/capture';
import { sound } from 'src/game/sound';
import { t } from 'src/i18n';

const props = defineProps<{ modelValue: number; min: number; max: number }>();
const emit = defineEmits<{ 'update:modelValue': [number]; settle: [number] }>();

const H = 46;
const uid = Math.random().toString(36).slice(2, 8);

const touched = ref(false);
const demo = ref(0);
let demoRaf = 0;
const demoLoop = (now: number) => {
  if (touched.value) {
    demo.value = 0;
    return;
  }
  demo.value = Math.sin(now / 420) * 0.22 * Math.max(0, Math.sin(now / 1400));
  demoRaf = requestAnimationFrame(demoLoop);
};
demoRaf = requestAnimationFrame(demoLoop);
const pos = ref(props.modelValue);
const year = computed(() => Math.max(props.min, Math.min(props.max, Math.round(pos.value))));
const frac = computed(() => (Math.round(pos.value) - pos.value + demo.value) * H);
const yearAt = (o: number) => {
  const y = year.value + o;
  return y < props.min || y > props.max ? '' : y;
};

watch(year, (y) => {
  sound.tick();
  emit('update:modelValue', y);
});

let drag = false;
let lastY = 0;
let lastT = 0;
let vel = 0;
let raf = 0;

function down(e: PointerEvent) {
  e.stopPropagation();
  capture(e);
  sound.unlock();
  touched.value = true;
  drag = true;
  cancelAnimationFrame(raf);
  lastY = e.clientY;
  lastT = performance.now();
  vel = 0;
}

function move(e: PointerEvent) {
  if (!drag) return;
  const d = (lastY - e.clientY) / H;
  pos.value = Math.max(props.min - 0.4, Math.min(props.max + 0.4, pos.value + d));
  const now = performance.now();
  vel = Math.max(-0.5, Math.min(0.5, (d / Math.max(1, now - lastT)) * 16));
  lastT = now;
  lastY = e.clientY;
}

function up() {
  if (!drag) return;
  drag = false;
  const tick = () => {
    vel *= 0.93;
    pos.value = Math.max(props.min, Math.min(props.max, pos.value + vel));
    if (Math.abs(vel) > 0.02) {
      raf = requestAnimationFrame(tick);
      return;
    }
    const target = Math.round(pos.value);
    const snap = () => {
      pos.value += (target - pos.value) * 0.3;
      if (Math.abs(target - pos.value) > 0.01) raf = requestAnimationFrame(snap);
      else {
        pos.value = target;
        emit('settle', target);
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
.drum {
  position: relative;
  width: 170px;
  height: 230px;
  touch-action: none;
  border-radius: 22px;
  background:
    radial-gradient(circle, rgb(255 255 255 / 8%) 40%, transparent 45%) 0 0 / 5px 5px,
    rgb(40 24 92 / 55%);
  border: 2.5px dotted #c4b0ff;
  box-shadow: 0 0 22px rgb(150 120 255 / 30%);
}
.window {
  position: absolute;
  inset: 0;
  overflow: hidden;
  border-radius: 20px;
  mask-image: linear-gradient(transparent, #000 24%, #000 76%, transparent);
}
.row {
  position: absolute;
  left: 0;
  right: 0;
  top: calc(50% - 23px);
  height: 46px;
  line-height: 46px;
  text-align: center;
  font-weight: 900;
  font-size: 1.55rem;
  color: #e4ecff;
  text-shadow: var(--cute-shadow);
}
.row.on {
  font-size: 2.4rem;
  color: #ffe08a;
  text-shadow:
    var(--cute-shadow),
    0 0 12px rgb(255 211 107 / 55%);
}
.band {
  position: absolute;
  left: 14px;
  right: 14px;
  top: calc(50% - 26px);
  height: 52px;
  border-top: 3px dotted #ffd36b;
  border-bottom: 3px dotted #ffd36b;
  pointer-events: none;
}
.pointer {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  font-style: normal;
  font-size: 15px;
  color: #ffd36b;
  text-shadow: 0 0 6px rgb(255 211 107 / 70%);
  pointer-events: none;
}
.pointer.l {
  left: -18px;
}
.pointer.r {
  right: -18px;
}
.hint {
  position: absolute;
  top: 15px;
  right: -64px;
  height: 200px;
  display: flex;
  align-items: center;
  gap: 2px;
  pointer-events: none;
  transition: opacity 0.4s;
}
.hint.dim {
  opacity: 0.4;
}
.hint svg {
  width: 30px;
  height: 200px;
  overflow: visible;
}
.hint .arrow {
  fill: none;
  stroke: #ffe08a;
  stroke-width: 3.2;
  stroke-linecap: round;
  stroke-dasharray: 0 7;
}
.hint .label {
  writing-mode: vertical-rl;
  color: #ffe08a;
  font-size: 14px;
  font-weight: 900;
  letter-spacing: 0.2em;
  text-shadow: var(--cute-shadow);
}
</style>
