<template>
  <q-page
    ref="pageRef"
    class="night-sky relative h-full overflow-y-auto overflow-x-hidden text-white">
    <CssFireworks v-if="r && (r.success || r.unlucky)" :top="30" :rate="500" />
    <div v-if="r" class="relative flex min-h-full flex-col items-center px-5 pb-6 pt-6">
      <!-- 標頭 -->
      <div class="art h-24 w-24">
        <DotShape :parts="r.success ? METRO_ART : r.unlucky ? UNLUCKY_ART : FAIL_ART" :step="3.2" />
      </div>
      <template v-if="r.success">
        <p class="glow-text mt-2 text-title font-black text-gold">成功進站！</p>
        <p class="flex items-center gap-2 text-body">
          <span class="mrt-badge small" :style="{ color: route?.color }">{{ route?.code }}</span>
          {{ route?.line }} {{ route?.station }}站
        </p>
      </template>
      <template v-else-if="r.unlucky">
        <p class="ribbon mt-2 font-black">史上最倒霉</p>
        <p class="mt-1 text-title font-black text-pink">{{ r.ending?.title }}</p>
      </template>
      <template v-else>
        <p class="mt-2 text-title font-black text-red">回不了家……</p>
        <p class="text-title font-black">{{ r.ending?.title }}</p>
      </template>

      <!-- 星等 -->
      <div class="stars mt-3 flex gap-1">
        <div v-for="k in 5" :key="k" class="h-11 w-11" :class="{ wobble: r.unlucky }">
          <DotShape
            :parts="k <= r.stars ? STAR_ART : STAR_EMPTY"
            :step="7"
            :delay="0.25 + k * 0.15" />
        </div>
      </div>
      <p v-if="r.unlucky" class="mt-1 text-[0.7rem] text-pink">1% 稀有彩蛋 🎉</p>

      <!-- 時間 -->
      <div
        class="dot-panel mt-4 w-full max-w-[22rem] p-4"
        :style="{ '--panel-shadow': route?.color }">
        <p class="text-[0.7rem] tracking-[0.3em] text-white/60">
          {{ r.success ? '進站時間' : '時間停在' }}
        </p>
        <p class="font-mono text-display font-bold text-gold">
          {{ formatClock(r.clock).slice(0, 5)
          }}<small class="sec">{{ formatClock(r.clock).slice(5) }}</small>
        </p>
        <p class="text-body">
          總花時 <b class="text-gold">{{ formatDuration(r.clock - START_CLOCK) }}</b>
        </p>
        <p v-if="r.success && store.isNewBest" class="new-best mt-1 text-body font-black text-pink">
          🏆 新紀錄！
        </p>
        <p v-else-if="!r.success && r.ending" class="mt-2 text-body text-white/80">
          {{ r.ending.text }}
        </p>
        <div class="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-left text-[0.75rem]">
          <span class="text-white/60">🏃 跑酷</span
          ><span class="text-right font-mono">{{ formatDuration(r.playSec) }}</span>
          <span class="text-white/60">🚶 移動</span
          ><span class="text-right font-mono">+{{ r.transitMin }} 分</span>
          <span class="text-white/60">❗ 事件</span
          ><span class="text-right font-mono"
            >{{ r.eventMin >= 0 ? '+' : '' }}{{ r.eventMin }} 分</span
          >
          <span class="text-white/60">🚇 排隊</span
          ><span class="text-right font-mono">+{{ r.queueMin }} 分</span>
          <template v-if="r.stageScores">
            <span class="text-white/60">🧧 獎勵</span
            ><span class="text-right font-mono text-gold">−{{ r.bonusSec }} 秒</span>
            <span class="text-white/60">💥 懲罰</span
            ><span class="text-right font-mono">+{{ r.penaltySec }} 秒</span>
          </template>
        </div>
        <div v-if="r.stageScores?.length" class="mt-3 flex flex-col gap-1 text-[0.75rem]">
          <p class="text-white/60">
            任務星
            <b class="text-gold">{{ missionStars }}</b> / {{ r.stageScores.length * 3 }}
          </p>
          <div class="flex justify-center gap-3">
            <span v-for="(sc, i) in r.stageScores" :key="i" class="font-mono">
              {{ i + 1 }}
              <b v-for="(on, k) in sc.stars" :key="k" :class="on ? 'text-gold' : 'text-white/20'"
                >★</b
              >
            </span>
          </div>
        </div>
        <p v-if="r.success" class="mt-3 text-[0.65rem] text-white/40">
          ★5 ≤ {{ starLimitLabel(5) }}・★4 ≤ {{ starLimitLabel(4) }}・★3 ≤
          {{ starLimitLabel(3) }}・★2 ≤ {{ starLimitLabel(2) }}
        </p>
      </div>

      <!-- 紀錄 -->
      <div class="log mt-4 w-full max-w-[22rem] text-left">
        <p class="mb-1 text-body font-black">紀錄</p>
        <div
          v-for="(l, i) in r.log"
          :key="i"
          class="entry flex gap-2 py-1 text-[0.75rem]"
          :class="l.kind">
          <span class="font-mono text-white/60">{{ formatClock(l.clock).slice(0, 5) }}</span>
          <span class="flex-1"
            ><b>{{ l.title }}</b> <span class="text-white/60">{{ l.text }}</span></span
          >
          <span
            v-if="l.minutes"
            class="font-mono"
            :class="l.minutes > 0 ? 'text-red' : 'text-green'">
            {{ l.minutes > 0 ? '+' : '' }}{{ l.minutes }}分
          </span>
        </div>
      </div>

      <div data-no-shot class="mt-5 flex w-full max-w-[22rem] flex-col gap-3">
        <button
          class="chubby-btn bg-gold py-3 text-title font-black tracking-[0.2em] text-black"
          @click="again">
          再撤一次
        </button>
        <div class="flex gap-3">
          <button
            class="chubby-btn flex-1 bg-white py-2 text-body font-black text-black"
            @click="router.replace({ name: 'RoutePage' })">
            換路線
          </button>
          <button
            class="chubby-btn flex-1 bg-pink py-2 text-body font-black text-black"
            @click="share">
            {{ shareLabel }}
          </button>
        </div>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import DotShape from 'components/DotShape.vue';
import CssFireworks from 'components/CssFireworks.vue';
import { FAIL_ART, METRO_ART, STAR_ART, STAR_EMPTY, UNLUCKY_ART } from 'src/game/dots';
import { useAppStore } from 'src/stores/app-store';
import { routeById } from 'src/game/routes';
import { START_CLOCK, formatClock, formatDuration, starLimitLabel } from 'src/game/score';
import { canShareImage, captureTop, shareImage } from 'src/utils/share';
import { sound } from 'src/game/sound';

const router = useRouter();
const store = useAppStore();
const r = computed(() => store.lastResult);
const route = computed(() => routeById(r.value?.routeId));
const missionStars = computed(
  () => r.value?.stageScores?.reduce((n, sc) => n + sc.stars.filter(Boolean).length, 0) ?? 0,
);
const pageRef = ref<{ $el: HTMLElement }>();
const shareLabel = ref('分享結果');

onMounted(() => {
  if (!r.value) router.replace({ name: 'HomePage' });
  else if (r.value.success) sound.success();
});

function again() {
  sound.unlock();
  router.replace({ name: 'GamePage' });
}

function shareText() {
  const res = r.value!;
  if (res.unlucky) return `跨年撤場大作戰：我遇到「${res.ending?.title}」，史上最倒霉 ★★★★★ 😭`;
  if (!res.success) return `跨年撤場大作戰：${res.ending?.title}，今晚回不了家了……`;
  return `跨年撤場大作戰：${formatClock(res.clock).slice(0, 5)} 擠進${route.value?.station}站 ${'★'.repeat(res.stars)}`;
}

async function share() {
  const text = shareText();
  const url = window.location.origin;
  try {
    if (canShareImage() && pageRef.value) {
      const el = pageRef.value.$el;
      const file = await captureTop(el, el.scrollHeight, 'nye-rush.png');
      if (await shareImage(file, text, url)) return;
    }
    await navigator.clipboard.writeText(`${text}\n${url}`);
    shareLabel.value = '已複製！';
  } catch {
    shareLabel.value = '分享失敗';
  }
}
</script>

<style scoped>
.art {
  animation: anim-pop 0.6s cubic-bezier(0.3, 1.8, 0.5, 1) both;
}
.mrt-badge.small {
  min-width: 2rem;
  height: 1.6rem;
  font-size: 0.65rem;
  border-width: 2px;
}
.ribbon {
  padding: 0.25rem 1.2rem;
  font-size: 1.6rem;
  letter-spacing: 0.3em;
  color: #000;
  background: repeating-linear-gradient(45deg, var(--c-gold) 0 10px, var(--c-pink) 10px 20px);
  border: 3px solid #fff;
  border-radius: 0.6rem;
  transform: rotate(-4deg);
  animation: anim-jelly 1.8s infinite;
}
.wobble {
  animation: anim-wiggle 1.4s ease-in-out infinite;
}
.sec {
  font-size: 1.6rem;
  opacity: 0.6;
}
.new-best {
  animation: anim-jelly 1.6s infinite;
}
.entry {
  border-bottom: 1px dashed rgba(255, 255, 255, 0.15);
}
.entry.stage b {
  color: var(--c-gold);
}
.entry.queue b {
  color: var(--c-blue);
}
</style>
