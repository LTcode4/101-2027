<template>
  <div class="birth-page">
    <button class="back-btn absolute left-3 top-3 z-30" @pointerdown.stop @click="prevStep">
      ‹ {{ t('btn.back') }}
    </button>

    <div
      class="birth absolute inset-x-0 bottom-0 z-30 flex flex-col items-center pb-8"
      @pointerdown.stop>
      <p class="step-title">
        <span :key="step" class="step-name">{{ t(STEP_TITLE[step]!) }}</span>
      </p>
      <YearScroller v-if="step === 'year'" v-model="draft.year" :min="MIN_YEAR" :max="maxYear" />
      <RingDial
        v-else-if="step === 'month'"
        v-model="monthIdx"
        :items="MONTHS"
        :size="dial(280)"
        :font-size="dial(20, 280)">
        <p class="dial-center">
          {{ monthIdx + 1 }}<small>{{ t('unit.month') }}</small>
        </p>
      </RingDial>
      <RingDial
        v-else-if="step === 'day'"
        v-model="dayIdx"
        :items="dayItems"
        :size="dial(300)"
        :font-size="dial(15, 300)">
        <p class="dial-center">
          {{ dayIdx + 1 }}<small>{{ t('unit.day') }}</small>
        </p>
      </RingDial>
      <template v-else-if="step === 'hour'">
        <RingDial
          v-model="hourIdx"
          :items="BRANCHES"
          :size="dial(290)"
          :font-size="dial(34, 290)"
          led>
          <LedText
            :text="BRANCHES[hourIdx]"
            :rows="13"
            :bead="0.3"
            thin
            :panel="false"
            glow
            color="#ffd84a"
            class="dial-led" />
          <p class="dial-sub">{{ HOUR_RANGES[hourIdx].replace(/^\S+\s*/, '') }}</p>
        </RingDial>
      </template>
      <div v-else-if="step === 'gender'" class="lanterns">
        <div
          v-for="g in GENDERS"
          :key="g.id"
          class="lantern"
          :class="{ fly: flying === g.id, gone: flying && flying !== g.id }"
          :style="{ '--c': g.color }"
          @pointerdown="lanternDown(g.id, $event)"
          @pointermove="lanternMove"
          @pointerup="lanternUp">
          <SkyLantern :color="g.color" :text="g.text" :yaw="g.yaw" />
        </div>
      </div>
      <div v-if="step !== 'gender'" class="ok-row">
        <span />
        <button class="ok-btn" :aria-label="'OK'" @click="nextStep">
          <DotSurface color="#ffc83d" />
          <svg class="ok-glyph" viewBox="0 0 100 100" aria-hidden="true">
            <circle
              v-for="(d, i) in CHECK_DOTS"
              :key="i"
              :cx="d[0] + 2"
              :cy="d[1] + 3"
              r="6.5"
              fill="#2b1663" />
            <circle
              v-for="(d, i) in CHECK_DOTS"
              :key="`c${i}`"
              :cx="d[0]"
              :cy="d[1]"
              r="6.5"
              fill="#fff" />
          </svg>
        </button>
        <button v-if="step === 'hour'" class="skip-btn" @click="unknownHour">
          {{ t('hour.unknown') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { sound } from 'src/game/sound';
import { capture } from 'src/utils/capture';
import { BRANCHES, HOUR_RANGES } from 'src/fortune/ganzhi';
import { useBirthDraft } from 'src/fortune/birthDraft';
import { taipeiYear } from 'src/utils/taipeiTime';
import { locale, t, type MessageKey } from 'src/i18n';
import YearScroller from 'components/fortune/YearScroller.vue';
import RingDial from 'components/fortune/RingDial.vue';
import SkyLantern from 'components/fortune/SkyLantern.vue';
import LedText from 'components/fortune/LedText.vue';
import DotSurface from 'components/fortune/DotSurface.vue';

type Step = 'year' | 'month' | 'day' | 'hour' | 'gender';
const BIRTH_STEPS: Step[] = ['year', 'month', 'day', 'hour', 'gender'];
const STEP_TITLE: Record<Step, MessageKey> = {
  year: 'step.year',
  month: 'step.month',
  day: 'step.day',
  hour: 'step.hour',
  gender: 'step.gender',
};
const CHECK_DOTS = (() => {
  const pts: [number, number][] = [];
  const seg = (a: [number, number], b: [number, number], n: number) => {
    for (let i = 0; i < n; i += 1) {
      const k = i / n;
      pts.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
    }
  };
  seg([24, 52], [42, 70], 3);
  seg([42, 70], [77, 32], 5);
  pts.push([77, 32]);
  return pts;
})();
const MONTHS = computed(() =>
  Array.from({ length: 12 }, (_, i) =>
    locale.value === 'en'
      ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][i]
      : `${i + 1}月`,
  ),
);
const GENDERS = [
  { id: 'M' as const, text: '男', color: '#ffc83d', yaw: 0.32 },
  { id: 'F' as const, text: '女', color: '#ffc83d', yaw: -0.32 },
];

const props = defineProps<{ pageW: number; pageH: number }>();
const emit = defineEmits<{
  burst: [];
  exit: [];
  done: [];
}>();

const { draft, daysIn } = useBirthDraft();
draft.gender = null;
const step = ref<Step>('year');
const monthIdx = computed({
  get: () => draft.month - 1,
  set: (v: number) => {
    draft.month = v + 1;
  },
});
const dayItems = computed(() => Array.from({ length: daysIn.value }, (_, i) => `${i + 1}`));
const dayIdx = computed({
  get: () => Math.min(draft.day, daysIn.value) - 1,
  set: (v: number) => {
    draft.day = v + 1;
  },
});
const hourIdx = computed({
  get: () => draft.hour ?? 6,
  set: (v: number) => {
    draft.hour = v;
  },
});
const MIN_YEAR = 1920;
const maxYear = taipeiYear();

function dial(base: number, ref0?: number) {
  const k = Math.min(
    1,
    (props.pageW * 0.86) / (ref0 ?? base),
    (props.pageH * 0.47) / (ref0 ?? base),
  );
  return Math.round(base * k);
}

function nextStep() {
  const i = BIRTH_STEPS.indexOf(step.value);
  if (draft.day > daysIn.value) draft.day = daysIn.value;
  sound.success();
  emit('burst');
  step.value = BIRTH_STEPS[i + 1];
}
function prevStep() {
  const i = BIRTH_STEPS.indexOf(step.value);
  sound.tick();
  if (i <= 0) emit('exit');
  else step.value = BIRTH_STEPS[i - 1];
}
function unknownHour() {
  draft.hour = null;
  nextStep();
}

const flying = ref<'M' | 'F' | null>(null);
let lantern: { id: 'M' | 'F'; y: number } | null = null;
function lanternDown(id: 'M' | 'F', e: PointerEvent) {
  if (flying.value) return;
  capture(e);
  lantern = { id, y: e.clientY };
}
function release() {
  if (!lantern) return;
  const { id } = lantern;
  lantern = null;
  flying.value = id;
  draft.gender = id;
  sound.success();
  setTimeout(() => emit('done'), 1100);
}
function lanternMove(e: PointerEvent) {
  if (lantern && lantern.y - e.clientY >= 40) release();
}
function lanternUp() {
  release();
}
</script>

<style scoped>
.birth-page {
  display: contents;
}

.birth {
  background: linear-gradient(transparent, rgb(5 8 20 / 85%) 30%);
  padding-top: 40px;
}
.step-name {
  font-size: 2rem;
  line-height: 1.1;
  letter-spacing: 0.12em;
  color: #ffe08a;
  -webkit-text-stroke: 7px #2b1663;
  paint-order: stroke fill;
  text-shadow:
    0 4px 0 #2b1663,
    0 0 16px rgb(255 211 107 / 45%);
  animation: pop 0.4s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.step-title {
  margin-bottom: 10px;
  font-size: 1.15rem;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-weight: 900;
  text-shadow: var(--cute-shadow);
}
.dial-center {
  text-align: center;
  font-size: 1.5rem;
  font-weight: 900;
  line-height: 1.2;
  color: #ffd36b;
}
.dial-center small {
  font-size: 0.7rem;
  color: rgb(255 255 255 / 85%);
}
.ok-row {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 14px;
  width: 100%;
  margin-top: 14px;
}
.ok-btn {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--btn-dots), var(--btn-red);
  border: 3px solid var(--btn-edge);
  color: #fff;
  text-shadow: var(--btn-text-edge);
  box-shadow: var(--btn-shadow);
}
.ok-btn::before {
  content: '';
  position: absolute;
  inset: -10px;
  border-radius: 50%;
  border: 2px dotted #ffe08a;
  animation: orbit-spin 7s linear infinite;
}
.ok-btn:active {
  transform: translateY(4px) scale(1.03, 0.95);
  box-shadow: var(--btn-shadow-down);
}
.ok-glyph {
  width: 36px;
  height: 36px;
}
.back-btn {
  padding: 4px 14px 4px 10px;
  font-size: 1rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 6%);
  border: 1.5px solid rgb(255 255 255 / 40%);
  color: rgb(255 255 255 / 85%);
  text-shadow: 0 1px 2px rgb(0 0 0 / 60%);
  -webkit-text-stroke: 0;
  font-weight: 900;
  white-space: nowrap;
  backdrop-filter: blur(2px);
}
.back-btn:active,
.skip-btn:active {
  background: rgb(255 255 255 / 16%);
}
.skip-btn {
  justify-self: start;
  padding: 5px 14px;
  font-size: 1.05rem;
  border-radius: 999px;
  background: rgb(255 255 255 / 6%);
  border: 1.5px solid rgb(255 255 255 / 40%);
  color: rgb(255 255 255 / 85%);
  text-shadow: 0 1px 2px rgb(0 0 0 / 60%);
  -webkit-text-stroke: 0;
  font-weight: 900;
  white-space: nowrap;
  backdrop-filter: blur(2px);
}
@keyframes orbit-spin {
  to {
    transform: rotate(360deg);
  }
}
.dial-led {
  font-size: 3.9rem;
  max-width: none;
  filter: drop-shadow(0 0 3px rgb(255 200 60 / 60%));
}
.dial-sub {
  margin-top: 2px;
  font-size: 1rem;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: rgb(255 255 255 / 90%);
  text-shadow: var(--cute-shadow);
}
.lanterns {
  position: relative;
  display: flex;
  gap: 36px;
  height: 230px;
  align-items: flex-end;
  padding-bottom: 30px;
}
.lantern {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 124px;
  height: 156px;
  filter: drop-shadow(0 0 6px rgb(255 200 110 / 70%)) drop-shadow(0 0 22px rgb(255 150 60 / 45%));
  cursor: pointer;
  touch-action: none;
  color: #000;
  animation: sway 2s ease-in-out infinite alternate;
  transition:
    transform 1.1s cubic-bezier(0.4, 0, 0.6, 1),
    opacity 0.6s;
}
.lantern.fly {
  transform: translateY(-120vh) scale(0.5);
  animation: none;
}
.lantern.gone {
  opacity: 0.15;
}
@keyframes sway {
  from {
    rotate: -4deg;
  }
  to {
    rotate: 4deg;
    translate: 0 -6px;
  }
}
@keyframes pop {
  from {
    transform: translateX(-50%) scale(0.3);
    opacity: 0;
  }
}
.ok-btn,
.skip-btn {
  position: relative;
  isolation: isolate;
}
</style>
