<template>
  <q-page class="relative h-full overflow-hidden bg-night text-white">
    <div
      ref="stageRef"
      class="absolute inset-0"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp" />

    <!-- 三線指示 -->
    <div
      v-if="phase === 'play' && hud"
      class="lanes pointer-events-none absolute inset-x-0 bottom-8 z-10 mx-auto"
      :class="{ rush: hud.dashReady >= 1 }">
      <i v-for="l in [-1, 0, 1]" :key="l" :class="{ on: hud.lane === l }" />
      <span class="charge" :style="{ '--k': hud.dashReady }" />
    </div>

    <!-- 教學：該怎麼滑 -->
    <div
      v-if="phase === 'play' && hud?.hint"
      class="turn urgent pointer-events-none absolute left-1/2 top-[30%] z-20">
      {{ hud.hint }}
    </div>

    <!-- 轉角提示 -->
    <div
      v-if="phase === 'play' && hud?.turn"
      class="turn pointer-events-none absolute left-1/2 top-[22%] z-20"
      :class="{ ok: hud.turn.ok, urgent: hud.turn.k > 0.55 }">
      {{ hud.turn.side > 0 ? '↱' : '↰' }}
    </div>

    <!-- HUD -->
    <template v-if="phase === 'play' && hud">
      <div class="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-center pt-3">
        <div
          class="clock dot-panel flex items-center gap-2 px-4 py-1"
          :style="{ '--panel-shadow': route.color }">
          <span class="text-[0.65rem] text-white/60">2026/1/1</span>
          <span class="font-mono text-title font-bold text-gold">{{ formatClock(hud.clock) }}</span>
        </div>
        <div class="mt-2 flex items-center gap-2 text-body">
          <span class="mrt-badge small" :style="{ color: route.color }">{{ route.code }}</span>
          <span class="font-black">{{ hud.stageName }}</span>
          <span class="text-white/60">{{ hud.stage + 1 }}/{{ hud.stages }}</span>
        </div>
        <div class="progress mt-1">
          <i :style="{ width: `${hud.progress * 100}%`, background: route.color }" />
        </div>
        <!-- 三星任務即時狀態 -->
        <div class="missions mt-1 flex items-center gap-3 font-mono text-[0.7rem]">
          <span :class="hud.stageTime <= hud.par ? 'ok' : 'ng'">
            ⏱ {{ Math.floor(hud.stageTime) }}/{{ hud.par }}s
          </span>
          <span :class="hud.pickupTotal && hud.pickups / hud.pickupTotal >= 0.7 ? 'ok' : ''">
            🧧 {{ hud.pickups }}/{{ hud.pickupTotal }}
          </span>
          <span :class="hud.hits === 0 ? 'ok' : 'ng'">💥 {{ hud.hits }}</span>
        </div>
        <!-- 魔王血條 -->
        <div v-if="hud.boss && hud.boss.hp > 0" class="boss mt-2 flex flex-col items-center">
          <p class="text-[0.7rem] font-black tracking-[0.3em] text-pink">BOSS</p>
          <div class="boss-bar">
            <i v-for="k in hud.boss.max" :key="k" :class="{ on: k <= hud.boss.hp }" />
          </div>
          <p class="text-white/70 text-[0.65rem]">撞金色的 ✨</p>
        </div>
      </div>
      <!-- 連擊 -->
      <div
        v-if="hud.combo >= 2"
        :key="hud.combo"
        class="combo pointer-events-none absolute left-3 top-36 font-black">
        <span class="text-white/70 text-[0.7rem]">COMBO</span>
        <b>×{{ hud.combo }}</b>
      </div>
      <div class="pointer-events-none absolute left-3 top-24 text-left">
        <p class="text-[0.65rem] text-white/60">👥</p>
        <div class="density">
          <i v-for="k in 8" :key="k" :class="{ on: hud.density * 8 >= k - 0.5 }" />
        </div>
      </div>
      <button
        class="pause absolute right-3 top-3 text-title"
        @pointerdown.stop
        @click="togglePause">
        ❚❚
      </button>
      <!-- 目標方向箭頭 -->
      <div
        v-if="!hud.goalVisible"
        class="goal-arrow pointer-events-none absolute"
        :style="arrowStyle">
        <span>▲</span>
        <small class="font-mono">{{ Math.round(hud.goalDist) }}m</small>
      </div>

      <p
        class="pointer-events-none absolute bottom-3 left-0 right-0 text-center text-[0.7rem] text-white/40">
        {{ hud.street }}
      </p>
    </template>

    <!-- 開場 -->
    <div
      v-if="phase === 'intro'"
      class="intro absolute inset-0 z-20 flex flex-col items-center justify-between py-[18%]"
      @pointerdown.stop>
      <div class="flex flex-col items-center">
        <p class="year font-mono font-bold">2026</p>
        <p class="glow-text text-title font-black tracking-[0.4em] text-gold">新年快樂！</p>
      </div>
      <div class="flex flex-col items-center gap-3">
        <p class="text-body text-white/80">🚇 衝向{{ route.station }}站</p>
        <button
          class="chubby-btn bg-gold px-8 py-2 text-title font-black text-black"
          @click="skipIntro">
          出發 ›
        </button>
      </div>
    </div>

    <!-- 新手提示 -->
    <div
      v-if="phase === 'play' && showTips"
      class="tips dot-panel pointer-events-none absolute inset-x-6 bottom-28 p-3 text-body">
      <div class="swipe-demo"><span>👆</span></div>
      <p class="text-center text-title font-black">← → 換線</p>
      <p class="text-center text-body">↑ 跳 · ↓ 滑</p>
    </div>

    <!-- 事件 -->
    <EventOverlay
      v-if="activeEvent"
      :key="eventKey"
      :ev="activeEvent"
      :escape="hud?.escape ?? null" />
    <TransitPanel
      v-if="transit"
      :options="transit.options"
      :next="transit.next"
      :index="transit.index"
      :color="route.color"
      @choose="onChoose" />

    <!-- 提示訊息 -->
    <transition-group
      name="toast"
      tag="div"
      class="pointer-events-none absolute inset-x-0 top-28 z-40 flex flex-col items-center gap-2">
      <div
        v-for="t in toasts"
        :key="t.id"
        class="toast dot-panel px-4 py-2 text-body"
        :class="t.kind">
        {{ t.text }}
      </div>
    </transition-group>

    <div
      v-if="stageBanner"
      class="banner pointer-events-none absolute inset-x-0 top-[34%] z-20 text-center">
      <p
        class="text-[0.7rem] tracking-[0.4em]"
        :class="stageBanner.boss ? 'text-pink' : 'text-gold'">
        {{ stageBanner.boss ? 'FINAL STAGE' : `STAGE ${stageBanner.n}` }}
      </p>
      <p class="text-display font-black">{{ stageBanner.name }}</p>
      <p class="text-body text-white/80">{{ stageBanner.street }}</p>
      <p class="mt-2 text-body text-white/80">⏱ · 🧧 · 💥</p>
      <p v-if="stageBanner.boss" class="mt-1 text-body font-black text-pink">👊 BOSS</p>
    </div>

    <!-- 飄字 -->
    <div
      v-for="p in popups"
      :key="p.id"
      class="popup pointer-events-none absolute z-30 font-black"
      :class="p.kind"
      :style="{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }">
      {{ p.text }}
    </div>

    <!-- 過關結算 -->
    <div
      v-if="clear"
      class="clear pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center">
      <p class="text-[0.8rem] tracking-[0.5em] text-gold">STAGE CLEAR</p>
      <p class="text-display font-black">{{ clear.name }}</p>
      <div class="stars my-3 flex gap-3">
        <span
          v-for="(on, k) in clear.score.stars"
          :key="k"
          class="star"
          :class="{ on }"
          :style="{ animationDelay: `${0.25 + k * 0.28}s` }">
          ★
        </span>
      </div>
      <div class="dot-panel flex flex-col gap-1 px-5 py-3 text-body">
        <p :class="clear.score.stars[0] ? 'ok' : 'ng'">
          ⏱ {{ clear.score.time.toFixed(1) }}s / {{ clear.score.par }}s
        </p>
        <p :class="clear.score.stars[1] ? 'ok' : 'ng'">
          🧧 {{ clear.score.pickups }}/{{ clear.score.total }}
        </p>
        <p :class="clear.score.stars[2] ? 'ok' : 'ng'">💥 {{ clear.score.hits }}</p>
      </div>
    </div>

    <div
      v-if="phase === 'loading'"
      class="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-night">
      <div class="loader" />
      <p class="text-body text-white/60">{{ loadError || '載入中…' }}</p>
    </div>

    <div
      v-if="paused"
      class="absolute inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-black/80">
      <p class="text-title font-black">暫停</p>
      <button
        class="chubby-btn bg-gold px-8 py-2 text-title font-black text-black"
        @click="togglePause">
        繼續
      </button>
      <button class="text-body text-white/60 underline" @click="quit">回首頁</button>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { captureException } from '@sentry/vue';
import EventOverlay from 'components/EventOverlay.vue';
import TransitPanel from 'components/TransitPanel.vue';
import { NyeGame } from 'src/game/NyeGame';
import type { ActiveEvent, HudState, Popup } from 'src/game/NyeGame';
import type { StageScore } from 'src/game/level';
import { ROUTES, routeById } from 'src/game/routes';
import type { StageDef, TransitOption } from 'src/game/routes';
import { useAppStore } from 'src/stores/app-store';
import { detectQuality } from 'src/game/quality';
import { formatClock } from 'src/game/score';
import { sound } from 'src/game/sound';
import { useLandscapeTouch } from 'src/utils/orientation';
import { track } from 'src/utils/track';
import { capture } from 'src/utils/capture';
import type { EggId } from 'src/game/events';

const store = useAppStore();
const router = useRouter();
const vRoute = useRoute();
const route = computed(() => routeById(store.routeId) ?? ROUTES[0]);
const stageRef = ref<HTMLElement>();
const game = shallowRef<NyeGame | null>(null);
const phase = ref<'loading' | 'intro' | 'play'>('loading');
const loadError = ref('');
const hud = shallowRef<HudState | null>(null);
const activeEvent = shallowRef<ActiveEvent | null>(null);
const eventKey = ref(0);
const transit = shallowRef<{ options: TransitOption[]; next: StageDef; index: number } | null>(
  null,
);
const toasts = ref<{ id: number; text: string; kind: string }[]>([]);
const stageBanner = ref<{ n: number; name: string; street: string; boss: boolean } | null>(null);
const popups = ref<(Popup & { id: number })[]>([]);
const clear = shallowRef<{ name: string; score: StageScore } | null>(null);
let popupId = 0;
function popup(p: Popup) {
  popupId += 1;
  const id = popupId;
  popups.value.push({ ...p, id });
  if (popups.value.length > 5) popups.value.shift();
  window.setTimeout(() => {
    popups.value = popups.value.filter((x) => x.id !== id);
  }, 1100);
}
const showTips = ref(!store.tutorialSeen);
const paused = ref(false);
const landscape = useLandscapeTouch();

let toastId = 0;
function toast(text: string, kind = '') {
  toastId += 1;
  const id = toastId;
  toasts.value.push({ id, text, kind });
  if (toasts.value.length > 3) toasts.value.shift();
  window.setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }, 2600);
}

let bannerTimer = 0;
function banner(n: number, s: StageDef) {
  stageBanner.value = {
    n,
    name: s.name,
    street: s.street,
    boss: n === route.value.stages.length,
  };
  window.clearTimeout(bannerTimer);
  bannerTimer = window.setTimeout(() => {
    stageBanner.value = null;
  }, 2200);
}

// ── 搖桿與手勢 ──
const joy = reactive({ on: false, id: -1, ox: 0, oy: 0 });

function localXY(e: PointerEvent) {
  const r = stageRef.value!.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

// ── 唯一的操作：滑動（左右換線、上跳、下滑） ──
const SWIPE_PX = 26;
function onDown(e: PointerEvent) {
  if (!game.value || phase.value !== 'play' || transit.value) return;
  sound.unlock();
  capture(e);
  if (joy.on) return;
  const p = localXY(e);
  joy.on = true;
  joy.id = e.pointerId;
  joy.ox = p.x;
  joy.oy = p.y;
  if (showTips.value) {
    showTips.value = false;
    store.markTutorialSeen();
  }
}

function onMove(e: PointerEvent) {
  if (!game.value || e.pointerId !== joy.id) return;
  const p = localXY(e);
  const dx = p.x - joy.ox;
  const dy = p.y - joy.oy;
  if (Math.hypot(dx, dy) < SWIPE_PX) return;
  let dir: 'left' | 'right' | 'up' | 'down';
  if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 'right' : 'left';
  else dir = dy > 0 ? 'down' : 'up';
  game.value.swipe(dir);
  // 同一次觸控可以連續滑：從目前位置重新起算
  joy.ox = p.x;
  joy.oy = p.y;
}

function onUp(e: PointerEvent) {
  if (e.pointerId === joy.id) {
    joy.on = false;
    joy.id = -1;
  }
}

// 鍵盤（桌機測試用）：方向鍵／WASD
const KEYS: Record<string, 'left' | 'right' | 'up' | 'down'> = {
  ArrowLeft: 'left',
  a: 'left',
  ArrowRight: 'right',
  d: 'right',
  ArrowUp: 'up',
  w: 'up',
  ' ': 'up',
  ArrowDown: 'down',
  s: 'down',
};
function onKey(e: KeyboardEvent) {
  if (transit.value || e.type !== 'keydown' || e.repeat) return;
  const dir = KEYS[e.key];
  if (dir) game.value?.swipe(dir);
}

const arrowStyle = computed(() => {
  const h = hud.value;
  if (!h) return {};
  const el = stageRef.value;
  const w = el?.clientWidth ?? 375;
  const hh = el?.clientHeight ?? 667;
  const r = Math.min(w, hh) * 0.4;
  const x = w / 2 + Math.sin(h.goalAngle) * r;
  const y = hh / 2 - Math.cos(h.goalAngle) * r * 1.3;
  return {
    left: `${Math.max(30, Math.min(w - 30, x))}px`,
    top: `${Math.max(110, Math.min(hh - 80, y))}px`,
    transform: `translate(-50%, -50%) rotate(${h.goalAngle}rad)`,
    color: route.value.color,
  };
});

function skipIntro() {
  game.value?.skipIntro();
}

function onChoose(o: TransitOption) {
  transit.value = null;
  game.value?.chooseTransit(o);
}

function togglePause() {
  paused.value = !paused.value;
  game.value?.setPaused(paused.value);
}

function quit() {
  router.replace({ name: 'HomePage' });
}

watch(landscape, (v) => {
  if (v && !paused.value) togglePause();
});

function onVisibility() {
  if (document.hidden && !paused.value && phase.value === 'play') togglePause();
}

onMounted(async () => {
  if (!stageRef.value) return;
  const settings = store.quality ?? detectQuality().settings;
  store.quality = settings;
  const q = vRoute.query;
  const egg = typeof q.egg === 'string' ? (q.egg as EggId) : null;
  const ev = typeof q.event === 'string' ? q.event : null;
  try {
    const g = await NyeGame.create(
      stageRef.value,
      settings,
      route.value,
      {
        onHud: (h) => {
          hud.value = h;
        },
        onIntroDone: () => {
          phase.value = 'play';
        },
        onStageStart: (i, s) => banner(i + 1, s),
        onEvent: (e) => {
          eventKey.value += 1;
          activeEvent.value = e;
        },
        onEventResult: (text, minutes, ok) => {
          const m = minutes === 0 ? '' : minutes > 0 ? ` +${minutes}分` : ` −${-minutes}分`;
          activeEvent.value = null;
          toast(`${ok ? '✓' : '✕'} ${text}${m}`, ok ? 'good' : 'bad');
        },
        onTransit: (options, next, index) => {
          joy.on = false;
          transit.value = { options, next, index };
        },
        onToast: (t) => toast(t),
        onPopup: (p) => popup(p),
        onStageClear: (_i, name, score) => {
          joy.on = false;
          clear.value = { name, score };
          window.setTimeout(() => {
            clear.value = null;
          }, 2500);
        },
        onFinish: (r) => {
          store.submitResult(r);
          track('level_end', {
            route: r.routeId,
            success: r.success,
            stars: r.stars,
            clock: Math.round(r.clock),
            ending: r.ending?.id,
          });
          router.replace({ name: 'ResultPage' });
        },
        onQualityChange: () => toast('已降低畫質'),
      },
      { egg, event: ev },
    );
    game.value = g;
    phase.value = 'intro';
    track('level_start', { route: route.value.id });
    if (process.env.DEV || q.debug === 'true') (window as unknown as { game: NyeGame }).game = g;
  } catch (e) {
    captureException(e);
    loadError.value = '不支援 3D（需 WebGL2）';
  }
  window.addEventListener('keydown', onKey);
  window.addEventListener('keyup', onKey);
  document.addEventListener('visibilitychange', onVisibility);
});

onBeforeUnmount(() => {
  game.value?.dispose();
  window.removeEventListener('keydown', onKey);
  window.removeEventListener('keyup', onKey);
  document.removeEventListener('visibilitychange', onVisibility);
});
</script>

<style scoped>
.missions span {
  color: rgb(255 255 255 / 70%);
}
.missions .ok,
.clear .ok {
  color: var(--gold, #ffd36b);
}
.missions .ng,
.clear .ng {
  color: rgb(255 255 255 / 45%);
}
.boss-bar {
  display: flex;
  gap: 3px;
  margin: 3px 0;
}
.boss-bar i {
  width: 22px;
  height: 8px;
  background-image: radial-gradient(circle, rgb(255 111 181 / 25%) 45%, transparent 50%);
  background-size: 4px 4px;
}
.boss-bar i.on {
  background-image: radial-gradient(circle, #ff6fb5 45%, transparent 50%);
}
.combo {
  display: flex;
  flex-direction: column;
  line-height: 1;
  animation: pop 0.25s ease-out;
}
.combo b {
  font-size: 2rem;
  color: #ffd36b;
  text-shadow: 0 0 10px rgb(255 211 107 / 60%);
}
.popup {
  transform: translate(-50%, -100%);
  white-space: nowrap;
  font-size: 0.95rem;
  text-shadow:
    0 2px 0 #000,
    0 0 8px rgb(0 0 0 / 80%);
  animation: rise 1.1s ease-out forwards;
}
.popup.good {
  color: #ffd36b;
}
.popup.combo {
  color: #ff6fb5;
  font-size: 1.15rem;
}
.popup.bad {
  color: #ff5a5a;
}
.popup.boss {
  color: #ff6fb5;
  font-size: 1.4rem;
}
.clear {
  background: radial-gradient(circle, rgb(5 6 12 / 75%) 30%, rgb(5 6 12 / 30%) 75%);
  animation: fade-in 0.25s ease-out;
}
.clear .star {
  font-size: 3rem;
  color: rgb(255 255 255 / 18%);
  transform: scale(0.4);
  opacity: 0;
  animation: star-in 0.35s cubic-bezier(0.3, 1.6, 0.5, 1) forwards;
}
.clear .star.on {
  color: #ffd36b;
  text-shadow: 0 0 14px rgb(255 211 107 / 80%);
}
@keyframes rise {
  0% {
    opacity: 0;
    transform: translate(-50%, -60%) scale(0.7);
  }
  15% {
    opacity: 1;
    transform: translate(-50%, -110%) scale(1.15);
  }
  100% {
    opacity: 0;
    transform: translate(-50%, -260%) scale(1);
  }
}
@keyframes pop {
  0% {
    transform: scale(1.5);
  }
  100% {
    transform: scale(1);
  }
}
@keyframes star-in {
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes fade-in {
  from {
    opacity: 0;
  }
}
.swipe-demo {
  position: relative;
  height: 44px;
  margin: 0 auto 4px;
  width: 140px;
  border-bottom: 3px dotted rgb(255 255 255 / 40%);
}
.swipe-demo span {
  position: absolute;
  top: 0;
  left: 50%;
  font-size: 2rem;
  transform: translateX(-50%);
  animation: swipe-lr 1.6s ease-in-out infinite;
}
@keyframes swipe-lr {
  0%,
  100% {
    left: 15%;
  }
  50% {
    left: 85%;
  }
}
.lanes {
  display: flex;
  justify-content: center;
  gap: 18px;
  width: 140px;
}
.lanes i {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 3px dotted rgb(255 255 255 / 40%);
  transition: all 0.12s;
}
.lanes i.on {
  border: none;
  background: var(--c-gold);
  box-shadow: 0 0 12px rgba(255, 211, 107, 0.8);
  transform: scale(1.2);
}
.lanes.rush i.on {
  background: var(--c-pink, #ff6fb5);
  box-shadow: 0 0 18px rgba(255, 111, 181, 0.9);
}
.lanes .charge {
  position: absolute;
  left: 0;
  right: 0;
  bottom: -10px;
  height: 4px;
  background: linear-gradient(
    90deg,
    var(--c-gold) calc(var(--k, 0) * 100%),
    rgb(255 255 255 / 15%) 0
  );
  border-radius: 4px;
}
.turn {
  transform: translateX(-50%);
  font-size: 4.5rem;
  font-weight: 900;
  line-height: 1;
  color: #ffd36b;
  text-shadow:
    0 0 16px rgb(255 211 107 / 80%),
    0 3px 0 #000;
}
.turn.urgent {
  animation: turn-pulse 0.35s infinite alternate;
}
.turn.ok {
  color: #6dffb0;
  animation: none;
}
@keyframes turn-pulse {
  to {
    transform: translateX(-50%) scale(1.25);
  }
}
.clock {
  border-radius: 999px;
}
.mrt-badge.small {
  min-width: 2rem;
  height: 1.6rem;
  font-size: 0.65rem;
  border-width: 2px;
}
.progress {
  width: 55%;
  height: 0.35rem;
  border-radius: 1rem;
  background: rgba(255, 255, 255, 0.2);
  overflow: hidden;
}
.progress i {
  display: block;
  height: 100%;
  transition: width 0.2s;
}
.density {
  display: flex;
  gap: 3px;
  margin-top: 2px;
}
.density i {
  width: 0.55rem;
  height: 0.55rem;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.2);
}
.density i.on {
  background: var(--c-pink);
  box-shadow: 0 0 6px var(--c-pink);
}
.pause {
  width: 2.4rem;
  height: 2.4rem;
  border-radius: 50%;
  border: 2px solid rgba(255, 255, 255, 0.5);
  font-size: 0.8rem;
}
.goal-arrow {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 1.6rem;
  text-shadow: 0 0 8px currentColor;
}
.goal-arrow small {
  font-size: 0.6rem;
  color: #fff;
}
.dash {
  width: 4.6rem;
  height: 4.6rem;
  background: conic-gradient(var(--c-gold) calc(var(--k) * 360deg), rgba(255, 255, 255, 0.3) 0);
}
.dash.ready {
  animation: anim-jelly 2s infinite;
}
.year {
  font-size: 6rem;
  line-height: 1;
  color: #fff;
  text-shadow:
    0 0 20px #ffd36b,
    0 6px 0 #000;
  animation: anim-pop 0.8s cubic-bezier(0.3, 1.8, 0.5, 1) both;
}
.tips {
  animation: anim-rise 0.5s 0.6s both;
}
.toast.good {
  --panel-shadow: var(--c-green);
}
.toast.bad {
  --panel-shadow: var(--c-red);
}
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-10px);
}
.banner {
  text-shadow: 0 3px 0 #000;
  animation: anim-rise 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) both;
}
.banner .text-display {
  font-size: 2.4rem;
}
.loader {
  width: 3rem;
  height: 3rem;
  border-radius: 50%;
  border: 4px dotted var(--c-gold);
  animation: spin 1.2s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
