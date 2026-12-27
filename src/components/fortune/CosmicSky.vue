<template>
  <div class="cosmic pointer-events-none absolute inset-0 overflow-hidden">
    <div class="moon-wrap" :style="moonStyle">
      <button
        class="moon pointer-events-auto"
        :aria-label="moonLabel"
        @pointerdown.stop
        @click.stop="tapMoon"></button>
      <p v-if="bubble" class="bubble">
        <b>{{ pick(moon.name) }} · {{ Math.round(moon.illum * 100) }}%</b>
        <span class="age">{{ ageText }}</span>
        <span>{{ pick(moon.fun) }}</span>
      </p>
    </div>
    <i
      v-for="m in meteors"
      :key="m.id"
      class="meteor"
      :style="{ left: `${m.x}%`, top: `${m.y}%` }" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { moonPhase } from 'src/fortune/moon';
import { sound } from 'src/game/sound';
import { locale, pick } from 'src/i18n';
import { now as twNow } from 'src/utils/taipeiTime';

const moon = ref(moonPhase(new Date(twNow())));
const ageText = computed(() => {
  const m = moon.value;
  const d = Math.max(1, Math.round(m.next.days));
  return locale.value === 'en'
    ? `Day ${m.age.toFixed(1)} · ${m.next.name.en} in ${d}d`
    : `月齡 ${m.age.toFixed(1)} 天 · 再 ${d} 天${m.next.name.zh}`;
});
const moonLabel = computed(() => (locale.value === 'en' ? 'Tonight’s moon' : '今晚的月亮'));

const props = defineProps<{
  track?: () => { x: number; y: number; visible: boolean } | null;
}>();

const pos = ref({ x: 0.17, y: 0.13, visible: true });
const moonStyle = computed(() => ({
  left: `${pos.value.x * 100}%`,
  top: `${pos.value.y * 100}%`,
  opacity: pos.value.visible ? 1 : 0,
}));
let trackRaf = 0;
function follow() {
  const p = props.track?.();
  if (p) pos.value = p;
  trackRaf = requestAnimationFrame(follow);
}

const bubble = ref(false);
let bubbleTimer = 0;
function tapMoon() {
  sound.unlock();
  sound.success();
  moon.value = moonPhase(new Date(twNow()));
  bubble.value = true;
  window.clearTimeout(bubbleTimer);
  bubbleTimer = window.setTimeout(() => {
    bubble.value = false;
  }, 3200);
}

const meteors = ref<{ id: number; x: number; y: number }[]>([]);
let id = 0;
let timer = 0;
function spawn() {
  id += 1;
  const m = { id, x: 20 + Math.random() * 70, y: Math.random() * 25 };
  meteors.value.push(m);
  window.setTimeout(() => {
    meteors.value = meteors.value.filter((v) => v.id !== m.id);
  }, 1300);
  timer = window.setTimeout(spawn, 1800 + Math.random() * 3200);
}
onMounted(() => {
  timer = window.setTimeout(spawn, 1200);
  follow();
});
onBeforeUnmount(() => {
  window.clearTimeout(timer);
  window.clearTimeout(bubbleTimer);
  cancelAnimationFrame(trackRaf);
});
</script>

<style scoped>
.moon-wrap {
  position: absolute;
  width: 0;
  height: 0;
  transition: opacity 0.4s;
}
.moon {
  position: absolute;
  left: -36px;
  top: -36px;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  -webkit-tap-highlight-color: transparent;
}
.moon:active {
  scale: 0.92;
}
.bubble {
  position: absolute;
  left: -40px;
  top: 40px;
  white-space: nowrap;
  display: flex;
  flex-direction: column;
  padding: 6px 12px;
  border-radius: 14px;
  background: rgb(20 10 50 / 90%);
  border: 2px dotted #ffe08a;
  color: #fff;
  font-size: 0.8rem;
  line-height: 1.35;
  animation: pop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.bubble .age {
  color: #c9c2ff;
  font-size: 0.72rem;
}
.bubble b {
  color: #ffe08a;
  font-weight: 400;
}
.meteor {
  position: absolute;
  width: 90px;
  height: 3px;
  border-radius: 3px;
  background: radial-gradient(circle, #fff 40%, transparent 45%) 0 0 / 6px 3px;
  mask-image: linear-gradient(90deg, transparent, #000);
  transform: rotate(155deg);
  animation: shoot 1.2s ease-in forwards;
}
@keyframes pop {
  from {
    transform: scale(0.3);
    opacity: 0;
  }
}
@keyframes shoot {
  from {
    opacity: 0;
    translate: 0 0;
  }
  15% {
    opacity: 1;
  }
  to {
    opacity: 0;
    translate: -160px 70px;
  }
}
@keyframes drift {
  to {
    transform: translateY(-6px);
  }
}
</style>
