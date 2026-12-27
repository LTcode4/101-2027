<template>
  <div class="jb" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <div class="pair" :class="state">
      <i class="cup" :class="{ flat: faces[0] }" :style="{ '--r': '-14deg', '--d': '0s' }" />
      <i class="cup" :class="{ flat: faces[1] }" :style="{ '--r': '18deg', '--d': '.08s' }" />
    </div>
    <p v-if="state === 'idle'" class="hint">{{ t('jiao.swipe') }}</p>
    <p v-else-if="state === 'landed'" class="res">
      <LedText :text="t(RESULT[result].key)" :panel="false" />
    </p>
  </div>
</template>

<script setup lang="ts">
import { t, type MessageKey } from 'src/i18n';
import { ref } from 'vue';
import { capture } from 'src/utils/capture';
import { sound } from 'src/game/sound';
import LedText from './LedText.vue';

const emit = defineEmits<{ done: [string] }>();

type R = 'holy' | 'laugh' | 'yin';
const RESULT: Record<R, { key: MessageKey; faces: [boolean, boolean] }> = {
  holy: { key: 'jiao.holy', faces: [true, false] },
  laugh: { key: 'jiao.laugh', faces: [true, true] },
  yin: { key: 'jiao.yin', faces: [false, false] },
};

const state = ref<'idle' | 'fly' | 'landed'>('idle');
const faces = ref<[boolean, boolean]>([false, false]);
const result = ref<R>('holy');
let throws = 0;
let y0 = 0;
let active = false;

function toss() {
  throws += 1;
  state.value = 'fly';
  sound.jump();
  const r = Math.random();
  result.value = throws >= 3 || r < 0.5 ? 'holy' : r < 0.75 ? 'laugh' : 'yin';
  setTimeout(() => {
    faces.value = RESULT[result.value].faces;
    state.value = 'landed';
    sound.bonk();
    if (result.value === 'holy') {
      sound.success();
      setTimeout(() => emit('done', t('jiao.holy')), 900);
    } else
      setTimeout(() => {
        state.value = 'idle';
      }, 1100);
  }, 950);
}

function down(e: PointerEvent) {
  e.stopPropagation();
  if (state.value === 'fly') return;
  capture(e);
  sound.unlock();
  active = true;
  y0 = e.clientY;
}

function move(e: PointerEvent) {
  if (!active || y0 - e.clientY < 40) return;
  active = false;
  toss();
}

function up() {
  active = false;
}
</script>

<style scoped>
.jb {
  display: flex;
  flex-direction: column;
  align-items: center;
  touch-action: none;
  width: 100%;
  height: 100%;
  justify-content: center;
}
.pair {
  display: flex;
  gap: 10px;
}
.cup {
  display: block;
  width: 34px;
  height: 52px;
  border-radius: 50% 50% 50% 50% / 60% 60% 40% 40%;
  background: radial-gradient(circle at 35% 35%, #ff7a6b, #b3141b 70%);
  box-shadow:
    inset -4px -4px 0 rgb(0 0 0 / 25%),
    0 0 10px rgb(232 65 60 / 50%);
  transform: rotate(var(--r));
}
.cup.flat {
  background: radial-gradient(circle, #e8b77a 30%, #a8662d 75%);
}
.pair.fly .cup {
  animation: toss 0.95s cubic-bezier(0.3, 0, 0.6, 1) both;
  animation-delay: var(--d);
}
.pair.landed .cup {
  animation: land 0.3s ease-out;
}
@keyframes toss {
  0% {
    transform: translateY(0) rotate(var(--r));
  }
  45% {
    transform: translateY(-120px) rotate(540deg);
  }
  100% {
    transform: translateY(0) rotate(calc(1080deg + var(--r)));
  }
}
@keyframes land {
  40% {
    transform: translateY(-8px) rotate(var(--r));
  }
}
.hint {
  margin-top: 8px;
  font-weight: 900;
  color: var(--c-gold, #ffd36b);
  text-shadow: var(--cute-shadow);
  animation: pulse 0.9s ease-in-out infinite alternate;
}
.res {
  margin-top: 8px;
  text-shadow: var(--cute-shadow);
  font-weight: 900;
  font-size: 0.85rem;
  color: #fff;
}
@keyframes pulse {
  to {
    transform: translateY(-4px);
    opacity: 0.6;
  }
}
</style>
