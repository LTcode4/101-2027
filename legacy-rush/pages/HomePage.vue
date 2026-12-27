<template>
  <q-page class="night-sky relative h-full overflow-hidden text-white">
    <div class="dither-dots pointer-events-none absolute inset-0 opacity-20" />
    <CssFireworks :top="38" />
    <div class="tower pointer-events-none absolute">
      <DotShape :parts="TOWER_ART" :step="2.2" />
    </div>
    <div class="skyline pointer-events-none absolute inset-x-0 bottom-0" />

    <div class="relative flex h-full flex-col items-center justify-between px-6 pb-[9%] pt-[14%]">
      <div class="flex flex-col items-center">
        <p class="glow-text font-mono text-title tracking-[0.3em] text-gold">2026 ✦ TAIPEI 101</p>
        <h1 class="title mt-2 font-black leading-none">
          <span class="block">跨年</span>
          <span class="block text-gold">撤場大作戰</span>
        </h1>
        <p class="mt-4 text-center text-body tracking-widest text-white/80">衝進捷運站！🎆</p>
        <p v-if="unsupported" class="mt-3 text-body text-red">不支援 3D（需 WebGL2）</p>
      </div>

      <div class="flex w-full flex-col items-center gap-3">
        <div v-if="best" class="dot-panel px-4 py-1 text-body">
          最佳 <b class="font-mono text-gold">{{ formatClock(best) }}</b>
        </div>
        <div v-if="store.unluckySeen.length" class="text-body text-pink">
          最倒霉 ×{{ store.unluckySeen.length }}
        </div>
        <button
          class="chubby-btn w-64 max-w-full bg-gold py-3 text-title font-black tracking-[0.3em] text-black disabled:opacity-60"
          :disabled="unsupported"
          @click="start">
          開始
        </button>
        <p class="text-center text-[0.65rem] leading-tight text-white/40">
          地圖資料 © OpenStreetMap contributors<br />本遊戲為虛構娛樂，與台北捷運公司無關
        </p>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import DotShape from 'components/DotShape.vue';
import CssFireworks from 'components/CssFireworks.vue';
import { TOWER_ART } from 'src/game/dots';
import { useAppStore } from 'src/stores/app-store';
import { detectQuality } from 'src/game/quality';
import { sound } from 'src/game/sound';
import { formatClock } from 'src/game/score';

const router = useRouter();
const store = useAppStore();
const best = computed(() => store.bestOverall);
const unsupported = ref(false);

const detected = detectQuality();
if (!detected.webgl2) unsupported.value = true;
store.webgl2 = detected.webgl2;
if (!store.quality) store.quality = detected.settings;

async function start() {
  sound.unlock();
  router.push({ name: 'RoutePage' });
}
</script>

<style scoped>
.title {
  font-size: 3.6rem;
  text-align: center;
  letter-spacing: 0.04em;
  text-shadow:
    0 4px 0 #000,
    0 0 18px rgba(255, 211, 107, 0.45);
  animation: anim-rise 0.8s cubic-bezier(0.3, 1.6, 0.5, 1) both;
}
.tower {
  left: 50%;
  bottom: 9%;
  width: 70%;
  height: 52%;
  transform: translateX(-50%);
  opacity: 0.9;
}
.skyline {
  height: 16%;
  background: linear-gradient(to top, var(--c-night) 35%, transparent),
    repeating-linear-gradient(90deg, rgba(255, 211, 107, 0.25) 0 2px, transparent 2px 9px);
  mask-image: linear-gradient(to top, #000 60%, transparent);
}
</style>
