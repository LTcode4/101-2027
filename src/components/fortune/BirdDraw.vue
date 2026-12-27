<template>
  <div class="bird-draw">
    <p class="hint">{{ state === 'picked' ? t('bird.open') : t('bird.tap') }}</p>
    <div class="stage">
      <button class="cage" :class="{ open: state !== 'idle' }" @click.stop="openCage">
        <span class="hook" />
        <span class="roof" />
        <span class="perch" />
        <span class="bars" />
        <span class="door" />
        <span class="base" />
      </button>
      <TapFinger v-if="state === 'idle'" class="cage-tap" />
      <span
        v-for="k in N"
        :key="k"
        class="env"
        :class="{
          pecked: state === 'peck' && k - 1 === pick,
          taken: (state === 'carry' || state === 'picked') && k - 1 === pick,
        }"
        :style="{ left: `${envX(k - 1)}px` }">
        <i class="seal" />
      </span>
      <span
        data-tap
        class="bird"
        :class="{ flip: facing < 0, inside }"
        :style="{ left: `${birdX}px` }"
        @click.stop="openCage">
        <span
          :key="hops"
          class="hopper"
          :class="{ peck: state === 'peck', idle: state === 'idle' }">
          <svg viewBox="-0.5 -0.5 16 12" aria-hidden="true">
            <g class="shade">
              <template v-for="(row, y) in BIRD" :key="y">
                <template v-for="(ch, x) in row" :key="x">
                  <circle v-if="ch !== '.'" :cx="x + 0.18" :cy="y + 0.2" r="0.5" />
                </template>
              </template>
            </g>
            <template v-for="(row, y) in BIRD" :key="`c${y}`">
              <template v-for="(ch, x) in row" :key="x">
                <circle v-if="ch !== '.'" :cx="x" :cy="y" r="0.5" :fill="COLORS[ch]" />
              </template>
            </template>
          </svg>
          <i v-if="state === 'carry'" class="held" />
        </span>
      </span>
      <span v-if="state === 'peck'" class="pop" :style="{ left: `${envX(pick) + ENV_W / 2}px` }">
        <i v-for="k in 5" :key="k" :style="{ '--a': `${k * 72}deg` }" />
      </span>
    </div>
    <button
      v-if="state === 'picked'"
      class="picked"
      :style="{ '--from': `${birdX + 28 - 160}px` }"
      @click.stop="open">
      <span class="paper">{{ lotName(lot).replace('籤', '卦') }}</span>
      <TapFinger class="picked-tap" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { t } from 'src/i18n';
import { lotName } from 'src/fortune/texts';
import { sound } from 'src/game/sound';
import TapFinger from './TapFinger.vue';

defineProps<{ lot: string }>();
const emit = defineEmits<{ open: [] }>();

const BIRD = [
  '......KKKK......',
  '.....KKKKKKK....',
  '....KKKKKKEKRR..',
  '....KKWWWWKKRRR.',
  '...GKWWWWWWKRR..',
  '..GGGGWWWWGG....',
  '.GGGGGGGGGGG....',
  'DGGGGGGGGGGG....',
  'DDGGGGGGGGG.....',
  'DD.GGGGGGG......',
  '....P..P........',
  '...PP.PP........',
];
const COLORS: Record<string, string> = {
  K: '#1d1b2e',
  W: '#ffffff',
  G: '#a3abc9',
  D: '#3c4160',
  R: '#ff4f6a',
  E: '#ff8fa0',
  P: '#ffb3c0',
};

const N = 6;
const ENV_W = 30;
const GAP = 6;
const START = 92;
const envX = (i: number) => START + i * (ENV_W + GAP);
const birdAt = (i: number) => envX(i) + ENV_W / 2 - 28;

const pick = Math.floor(Math.random() * N);

const CAGE_X = 17;
const DOOR_X = 52;

const state = ref<'idle' | 'opening' | 'hop' | 'peck' | 'carry' | 'picked'>('idle');
const inside = ref(true);
const birdX = ref(CAGE_X);
const facing = ref(1);
const hops = ref(0);

function hopTo(x: number) {
  facing.value = x >= birdX.value ? 1 : -1;
  birdX.value = x;
  hops.value += 1;
  sound.tick();
}

function openCage() {
  if (state.value !== 'idle') return;
  sound.unlock();
  sound.checkpoint();
  state.value = 'opening';
  let at = 650;
  window.setTimeout(() => {
    state.value = 'hop';
    hopTo(DOOR_X);
  }, at);
  window.setTimeout(() => {
    inside.value = false;
  }, at + 180);
  at += 420;
  const far = Math.min(N - 1, pick + 1);
  const steps = Array.from({ length: far + 1 }, (_, k) => k);
  if (far !== pick) steps.push(pick);
  steps.forEach((k, i) => {
    window.setTimeout(() => hopTo(birdAt(k)), at + i * 330);
  });
  at += steps.length * 330 + 120;
  window.setTimeout(() => {
    facing.value = 1;
    state.value = 'peck';
    sound.tick();
  }, at);
  window.setTimeout(() => sound.tick(), at + 220);
  window.setTimeout(() => sound.tick(), at + 440);
  at += 720;
  window.setTimeout(() => {
    state.value = 'carry';
    sound.swish();
    hopTo(132);
  }, at);
  at += 520;
  window.setTimeout(() => {
    state.value = 'picked';
    sound.success();
  }, at);
}

function open() {
  sound.checkpoint();
  emit('open');
}
</script>

<style scoped>
.bird-draw {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 320px;
  height: 300px;
  touch-action: none;
}
.hint {
  font-weight: 900;
  font-size: 1.15rem;
  color: #ffd84a;
  text-shadow: var(--cute-shadow);
  white-space: nowrap;
}
.stage {
  position: relative;
  width: 320px;
  height: 150px;
  margin-top: 110px;
  border-radius: 14px;
  background:
    radial-gradient(circle, rgb(255 255 255 / 10%) 35%, transparent 40%) 0 0 / 6px 6px,
    linear-gradient(#8a1f2a, #5a1020);
  box-shadow:
    inset 0 0 0 2px rgb(255 200 61 / 50%),
    0 4px 0 #2b0710;
}
.cage {
  position: absolute;
  left: 8px;
  bottom: 12px;
  width: 74px;
  height: 104px;
}
.cage .hook {
  position: absolute;
  left: 50%;
  top: -10px;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  border: 3px solid #e0b04a;
  border-radius: 50%;
  z-index: 3;
}
.cage .perch {
  position: absolute;
  left: 6px;
  right: 6px;
  bottom: 22px;
  height: 4px;
  border-radius: 2px;
  background: #c07a2a;
}
.cage .roof {
  position: absolute;
  inset: 0 0 auto;
  height: 26px;
  z-index: 3;
  border-radius: 37px 37px 0 0;
  border: 3px solid #e0b04a;
  border-bottom: 0;
}
.cage .bars {
  position: absolute;
  inset: 24px 0 10px;
  z-index: 3;
  background: repeating-linear-gradient(90deg, #e0b04a 0 2.5px, transparent 2.5px 10px);
  -webkit-mask: linear-gradient(90deg, #000 0 38px, transparent 38px 70px, #000 70px);
  mask: linear-gradient(90deg, #000 0 38px, transparent 38px 70px, #000 70px);
}
.cage .door {
  position: absolute;
  left: 38px;
  bottom: 10px;
  width: 32px;
  height: 52px;
  z-index: 4;
  background: repeating-linear-gradient(90deg, #ffd84a 0 2.5px, transparent 2.5px 7px);
  border: 2.5px solid #ffd84a;
  border-radius: 3px;
  transform-origin: 100% 50%;
  transition: transform 0.55s cubic-bezier(0.3, 1.5, 0.5, 1);
}
.cage.open .door {
  transform: perspective(160px) rotateY(-115deg);
}
.cage:not(.open) .door {
  animation: rattle 2.4s ease-in-out infinite;
}
@keyframes rattle {
  0%,
  80%,
  90%,
  100% {
    transform: none;
  }
  85% {
    transform: perspective(160px) rotateY(-8deg);
  }
  95% {
    transform: perspective(160px) rotateY(-5deg);
  }
}
.cage .base {
  position: absolute;
  z-index: 3;
  inset: auto -3px 0;
  height: 11px;
  border-radius: 4px;
  background: linear-gradient(#c07a2a, #7a4418);
}
.env {
  position: absolute;
  bottom: 22px;
  width: 30px;
  height: 46px;
  border-radius: 4px;
  background:
    radial-gradient(circle, rgb(255 255 255 / 14%) 35%, transparent 40%) 0 0 / 5px 5px,
    linear-gradient(#ff5a4f, #d8322c);
  border: 2px solid #ffd84a;
  box-shadow: 0 3px 0 #5a1020;
  transition:
    transform 0.5s cubic-bezier(0.3, 1.5, 0.5, 1),
    opacity 0.4s;
}
.env .seal {
  position: absolute;
  left: 50%;
  top: 12px;
  width: 12px;
  height: 12px;
  margin-left: -6px;
  border-radius: 50%;
  background: #ffd84a;
  box-shadow: inset 0 0 0 2px #c08a1a;
}
.env.pecked {
  animation: wiggle 0.22s ease-in-out 3;
}
@keyframes wiggle {
  50% {
    transform: translateY(-5px) rotate(-6deg);
  }
}
.env.taken {
  opacity: 0;
  transition: none;
}
.held {
  position: absolute;
  right: -10px;
  top: 12px;
  width: 18px;
  height: 26px;
  border-radius: 3px;
  background: linear-gradient(#ff5a4f, #d8322c);
  border: 2px solid #ffd84a;
  transform: rotate(14deg);
}
.pop {
  position: absolute;
  bottom: 66px;
  width: 0;
  height: 0;
  z-index: 5;
}
.pop i {
  position: absolute;
  width: 6px;
  height: 6px;
  margin: -3px;
  border-radius: 50%;
  background: #ffd84a;
  box-shadow: 0 0 6px #ffd84a;
  animation: pop 0.66s ease-out infinite;
}
@keyframes pop {
  from {
    transform: rotate(var(--a)) translateY(0) scale(1);
    opacity: 1;
  }
  to {
    transform: rotate(var(--a)) translateY(-20px) scale(0.3);
    opacity: 0;
  }
}
.bird {
  position: absolute;
  bottom: 14px;
  width: 56px;
  height: 42px;
  z-index: 6;
  cursor: pointer;
  filter: drop-shadow(0 0 4px rgb(255 255 255 / 45%));
  transition: left 0.3s ease-in-out;
}
.bird.inside {
  bottom: 36px;
  z-index: 2;
  filter: none;
}
.bird.flip {
  transform: scaleX(-1);
}
.hopper {
  display: block;
  width: 100%;
  height: 100%;
  animation: hop 0.3s ease-out;
}
.hopper.idle {
  animation: look 1.6s ease-in-out infinite;
}
@keyframes look {
  0%,
  100% {
    transform: none;
  }
  30% {
    transform: translateY(-3px);
  }
  60% {
    transform: rotate(-6deg);
  }
}
.hopper.peck {
  animation: peck 0.22s ease-in-out 3;
  transform-origin: 70% 90%;
}
.hopper svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.shade circle {
  fill: rgb(20 6 20 / 55%);
}
@keyframes hop {
  40% {
    transform: translateY(-14px);
  }
}
@keyframes peck {
  50% {
    transform: rotate(18deg) translateY(3px);
  }
}
.picked {
  position: absolute;
  top: 34px;
  left: 50%;
  width: 70px;
  height: 120px;
  margin-left: -35px;
  border-radius: 6px;
  background: linear-gradient(#fff3c4, #ffd884);
  border: 3px solid #e8413c;
  box-shadow:
    0 0 24px rgb(255 211 107 / 85%),
    0 4px 0 #7a2a12;
  animation: picked-in 0.6s cubic-bezier(0.2, 1.4, 0.5, 1) both;
}
.cage-tap {
  left: 52px;
  bottom: 52px;
}
.picked-tap {
  left: 50%;
  top: 70%;
}
.picked .paper {
  writing-mode: vertical-rl;
  font-weight: 900;
  font-size: 1.25rem;
  color: #b3201b;
  -webkit-text-stroke: 0;
  text-shadow: none;
}
@keyframes picked-in {
  from {
    transform: translate(var(--from, 0), 160px) scale(0.2) rotate(-20deg);

    opacity: 0;
  }
}
</style>
