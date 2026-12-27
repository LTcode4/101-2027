<template>
  <div class="lot" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
    <div class="tube" :style="{ transform: `rotate(${tilt}deg)` }">
      <i
        v-for="k in 9"
        :key="k"
        class="stick"
        :style="{
          left: `${10 + k * 8}%`,
          transform: `translateY(${-rise(k)}px) rotate(${(k - 5) * 3}deg)`,
        }" />
      <div class="body"><b>籤</b></div>
    </div>
    <button v-if="out" class="drop" @click.stop="open">
      <span>{{ lotName(lot) }}</span>
    </button>
    <div v-if="!out" class="meter"><i :style="{ width: `${energy * 100}%` }" /></div>
    <p class="hint">{{ out ? t('lot.open') : t('lot.shake') }}</p>
  </div>
</template>

<script setup lang="ts">
import { t } from 'src/i18n';
import { lotName } from 'src/fortune/texts';
import { ref } from 'vue';
import { capture } from 'src/utils/capture';
import { sound } from 'src/game/sound';

defineProps<{ lot: string }>();
const emit = defineEmits<{ open: [] }>();

const tilt = ref(0);
const energy = ref(0);
const out = ref(false);
let active = false;
let lastX = 0;
let lastDir = 0;

const rise = (k: number) =>
  energy.value * (k === 5 ? 34 : 6 + ((k * 7) % 5) * 3) + Math.abs(tilt.value) * 0.2;

function down(e: PointerEvent) {
  e.stopPropagation();
  if (out.value) return;
  capture(e);
  sound.unlock();
  active = true;
  lastX = e.clientX;
}

function move(e: PointerEvent) {
  if (!active || out.value) return;
  const dx = e.clientX - lastX;
  lastX = e.clientX;
  tilt.value = Math.max(-28, Math.min(28, tilt.value + dx * 0.6));
  const dir = Math.sign(dx);
  if (dir && dir !== lastDir && Math.abs(dx) > 2) {
    lastDir = dir;
    energy.value = Math.min(1, energy.value + 0.09);
    sound.tick();
  }
  if (energy.value >= 1) {
    out.value = true;
    active = false;
    tilt.value = 0;
    sound.success();
  }
}

function up() {
  active = false;
  const back = () => {
    tilt.value *= 0.8;
    if (Math.abs(tilt.value) > 0.5 && !active) requestAnimationFrame(back);
    else if (!active) tilt.value = 0;
  };
  back();
}

function open() {
  sound.checkpoint();
  emit('open');
}
</script>

<style scoped>
.lot {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 220px;
  height: 260px;
  touch-action: none;
}
.tube {
  position: relative;
  width: 110px;
  height: 190px;
  margin-top: 30px;
  transform-origin: 50% 100%;
}
.stick {
  position: absolute;
  bottom: 120px;
  width: 7px;
  height: 90px;
  border-radius: 3px;
  background: linear-gradient(#e8413c 0 14px, #e8b77a 14px);
}
.body {
  position: absolute;
  inset: 60px 0 0;
  border-radius: 10px 10px 18px 18px;
  background:
    radial-gradient(circle, rgb(255 255 255 / 10%) 40%, transparent 45%) 0 0 / 5px 5px,
    linear-gradient(90deg, #7a2a12, #c0582a 50%, #7a2a12);
  display: flex;
  align-items: center;
  justify-content: center;
  border: 3px solid #ffd36b;
}
.body b {
  font-size: 2.2rem;
  color: #ffd36b;
  text-shadow: var(--cute-shadow);
}
.drop {
  position: absolute;
  top: 40px;
  width: 44px;
  height: 160px;
  border-radius: 6px;
  background: linear-gradient(#e8413c 0 26px, #f3d39b 26px);
  border: 2px solid #ffd36b;
  box-shadow: 0 0 24px rgb(255 211 107 / 80%);
  animation: fly 0.7s cubic-bezier(0.2, 1.4, 0.5, 1) both;
}
.drop span {
  writing-mode: vertical-rl;
  font-weight: 900;
  font-size: 1.05rem;
  color: #7a2a12;
  margin-top: 22px;
  display: inline-block;
}
@keyframes fly {
  from {
    transform: translateY(80px) rotate(-30deg) scale(0.4);
    opacity: 0;
  }
}
.meter {
  margin-top: 8px;
  width: 120px;
  height: 6px;
  border-radius: 3px;
  background: rgb(255 255 255 / 15%);
}
.meter i {
  display: block;
  height: 100%;
  border-radius: 3px;
  background: #ffd36b;
  transition: width 0.15s;
}
.hint {
  margin-top: 6px;
  font-weight: 900;
  color: #ffd36b;
  text-shadow: var(--cute-shadow);
}
</style>
