<template>
  <q-page class="game cute relative overflow-hidden bg-night text-white">
    <div
      ref="stageRef"
      class="absolute inset-0"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp" />

    <CosmicSky v-if="ready" class="z-10" :track="moonTrack" />

    <div
      v-if="!ready"
      class="absolute inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-night">
      <p class="year-title"><LedText text="2027" :rows="11" /></p>
      <p class="text-body text-white/80">{{ loadError || t('load.ing') }}</p>
    </div>

    <template v-if="ready && phase === 'free'">
      <button class="lang-btn absolute right-3 top-3 z-30" @pointerdown.stop @click="switchLang">
        <DotSurface color="#7a5ae6" />{{ t('lang.switch') }}
      </button>
      <div class="pointer-events-none absolute inset-x-0 top-[12%] z-20 text-center">
        <TitleBoard :text="t('free.title')" />
      </div>
      <div v-if="taps < 3" class="tap-finger pointer-events-none absolute z-20" aria-hidden="true">
        <span class="ripple" />
        <span class="ripple ripple-2" />
        <svg class="hand" viewBox="-3 -3 46 54">
          <g
            fill="#000"
            stroke="#000"
            stroke-width="5"
            stroke-linejoin="round"
            stroke-linecap="round">
            <rect x="14" y="3" width="10" height="28" rx="5" />
            <ellipse cx="8" cy="31" rx="5" ry="7.5" transform="rotate(-30 8 31)" />
            <rect x="7" y="21" width="29" height="23" rx="10" />
          </g>
          <g fill="#fff">
            <rect x="14" y="3" width="10" height="28" rx="5" />
            <ellipse cx="8" cy="31" rx="5" ry="7.5" transform="rotate(-30 8 31)" />
            <rect x="7" y="21" width="29" height="23" rx="10" />
          </g>
          <path
            d="M24 23V30M30 24V30"
            fill="none"
            stroke="#cfd8e3"
            stroke-width="2.5"
            stroke-linecap="round"
            stroke-linejoin="round" />
        </svg>
      </div>
      <div
        class="pointer-events-none absolute inset-x-0 z-20 flex flex-col items-center gap-2"
        :class="taps < 3 ? 'bottom-[29%]' : 'bottom-[22%]'">
        <p v-if="taps < 3" class="hint-big">{{ t(TAP_HINT[taps]) }}</p>
        <div class="flex gap-2">
          <svg
            v-for="k in 3"
            :key="k"
            class="tap-star"
            :class="{ on: taps >= k }"
            :style="{ animationDelay: `${k * 0.45}s` }"
            viewBox="-12 -12 24 24"
            aria-hidden="true">
            <circle
              v-for="j in 8"
              :key="j"
              class="spark"
              :cx="Math.cos((j * Math.PI) / 4) * 8"
              :cy="Math.sin((j * Math.PI) / 4) * 8"
              :r="j % 2 ? 1.3 : 1.7" />
            <circle class="core" r="2.4" />
          </svg>
        </div>
      </div>
      <p class="drag-hint pointer-events-none absolute inset-x-0 bottom-[5.5%] z-20 text-center">
        {{ t('free.drag') }}
      </p>
      <div class="disclaimer pointer-events-none absolute bottom-0 left-0 z-20">
        <p>{{ t('disclaimer') }}</p>
        <p>
          <a
            class="pointer-events-auto"
            href="https://www.openstreetmap.org/copyright"
            target="_blank"
            rel="noopener"
            >© OpenStreetMap</a
          >
        </p>
        <p>{{ t('credit.data') }}</p>
      </div>
      <div
        v-if="taps >= 3"
        class="pointer-events-none absolute inset-x-0 top-[64%] z-30 flex -translate-y-1/2 justify-center">
        <button class="go-btn pointer-events-auto" @pointerdown.stop @click="startBirth">
          <DotSurface color="#ffc83d" />{{ t('free.go') }}
        </button>
      </div>
    </template>

    <router-view v-slot="{ Component }">
      <component
        :is="Component"
        v-if="ready && Component"
        :page-w="pageW"
        :page-h="pageH"
        @burst="game?.tapSky(0.3 + Math.random() * 0.4, 0.25)"
        @exit="leaveBirth"
        @done="beginReveal" />
    </router-view>

    <div
      v-if="
        ready &&
        chart &&
        (phase === 'reveal' || phase === 'bazi' || phase === 'draw' || phase === 'chart')
      "
      class="board absolute inset-x-2 bottom-3 z-20"
      :class="{ lifted: phase === 'chart' }"
      @pointerdown.stop>
      <ChartGrid
        ref="gridRef"
        :style="{ width: `${gridW}px`, margin: '0 auto' }"
        :chart="chart"
        :revealed="phase === 'reveal' ? revealed : null"
        :selected="phase === 'chart' ? selected : null"
        :liu="phase === 'chart' ? liu : null"
        @select="selectPalace"
        @star="showStar">
        <template v-if="phase === 'bazi'">
          <CrystalBall v-if="!baziShown" @done="onJiao" />
          <div v-else class="bazi">
            <div class="pillars">
              <div
                v-for="(p, i) in bazi!.pillars"
                :key="p.label"
                class="pillar"
                :style="{ animationDelay: `${i * 0.25}s` }">
                <small>{{ pillarLabel(p.label) }}</small>
                <b>{{ p.text[0] }}</b>
                <b>{{ p.text[1] }}</b>
              </div>
            </div>
            <div class="bars">
              <div v-for="e in ELEMENTS" :key="e" class="bar">
                <DotGlyph :char="e" :color="ELEMENT_HEX[e]" :grid="10" />
                <i :style="{ width: `${(bazi!.count[e] / 8) * 100}%`, animationDelay: '1s' }" />
              </div>
            </div>
            <p class="bazi-line">{{ baziLine(bazi!) }}</p>
          </div>
        </template>
        <template v-else>
          <DotGlyph
            :char="mingLine.icon"
            :color="mingLine.color"
            :grid="26"
            class="center-glyph"
            float
            twinkle />
          <p class="center-star">{{ mingLine.line }}</p>
          <p class="text-[0.65rem] text-white/80">{{ juName(chart) }} · {{ lunarText }}</p>
          <p v-if="bazi" class="text-[0.65rem] text-white/80">{{ baziLine(bazi) }}</p>
        </template>
      </ChartGrid>

      <template v-if="phase === 'chart'">
        <div v-if="selected !== null" class="sheet">
          <p class="sheet-title">
            <DotGlyph :char="palaceInfo.icon" :grid="12" />
            {{ palaceName(chart.palaces[selected].name) }} ·
            {{ palaceLabel(chart.palaces[selected].name) }}
          </p>
          <p class="sheet-line">
            <DotGlyph :char="selLine.icon" :color="selLine.color" :grid="12" /> {{ selLine.line }}
          </p>
          <p v-if="chart.palaces[selected].name === '官祿' && meme" class="sheet-job">
            {{ t('card.best') }}
            <b>{{ meme.job.title }}</b> · {{ t('card.ai') }}
            <b :class="`ai-${meme.job.key}`">{{ meme.job.ai }}%</b>
            <br /><small>{{ meme.job.shock }}</small>
          </p>
          <p class="text-[0.7rem] text-white/80">
            {{ selLine.stars.join(' · ') || '—' }} · {{ t('chart.lit') }}
          </p>
        </div>
        <div class="actions">
          <button class="hot" @click="backToCard">
            <DotSurface color="#ffc83d" />{{ t('btn.return') }}
          </button>
          <button @click="restart"><DotSurface color="#7a5ae6" />{{ t('btn.restart') }}</button>
        </div>
      </template>
    </div>

    <div
      v-if="ready && phase === 'draw'"
      class="overlay absolute inset-0 z-40 flex flex-col items-center justify-center"
      @pointerdown.stop>
      <CssFireworks v-if="cardOpen && cardFlipped" :rate="420" :top="70" />
      <BirdDraw v-if="!cardOpen" :lot="lot" @open="openCard" />
      <template v-else>
        <button
          class="home-btn absolute left-3 top-3 z-30"
          :aria-label="t('btn.home')"
          @click="goHome">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M3.5 11.2 12 4l8.5 7.2M6 9.6V20h4.4v-5.4h3.2V20H18V9.6"
              fill="none"
              stroke="currentColor"
              stroke-width="2.4"
              stroke-linecap="round"
              stroke-linejoin="round" />
          </svg>
        </button>
        <div
          class="card-fit"
          :class="{ pre: !cardFlipped }"
          :style="{ width: `${270 * cardK}px`, height: `${452 * cardK}px` }">
          <div :style="{ transform: `scale(${cardK})`, transformOrigin: 'top left' }">
            <YearCard ref="cardRef" :meme="meme!" :lot="lot" @flipped="onCardFlipped" />
          </div>
        </div>
        <div class="card-actions" :class="{ show: cardFlipped }">
          <button class="go-btn" :disabled="sharing" @click="share">
            <DotSurface color="#ffc83d" />{{ sharing ? t('btn.making') : t(shareKey) }}
          </button>
          <button class="ghost-btn" @click="toChart">
            <DotSurface color="#7a5ae6" />{{ t('btn.chart') }}
          </button>
          <a class="ghost-btn" :href="moreGamesUrl">
            <DotSurface color="#7a5ae6" />{{ t('btn.more') }}
          </a>
        </div>
      </template>
    </div>

    <div v-if="starPop" data-tap class="star-pop" @click="starPop = null">
      <DotGlyph
        :char="starPop.icon"
        :color="starPop.color"
        :grid="16"
        class="pop-glyph"
        float
        twinkle />
      <p class="text-title font-black text-gold">{{ starPop.name }}</p>
      <p>{{ starPop.line }}</p>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useBirthDraft } from 'src/fortune/birthDraft';
import { FortuneGame } from 'src/game/FortuneGame';
import { detectQuality } from 'src/game/quality';
import { sound } from 'src/game/sound';
import { useAppStore } from 'src/stores/app-store';
import { capture } from 'src/utils/capture';
import { buildChart, yearFortune, type BirthInput, type Chart } from 'src/fortune/ziwei';
import { buildBazi, type Bazi } from 'src/fortune/bazi';
import { ELEMENTS, mod } from 'src/fortune/ganzhi';
import { drawLot, memeCard } from 'src/fortune/meme';
import {
  ELEMENT_HEX,
  PALACE_INFO,
  STAR_INFO,
  baziLine,
  palaceLine,
  juName,
  palaceLabel,
  palaceName,
  pillarLabel,
  starLine,
  starName,
} from 'src/fortune/texts';
import ChartGrid from 'components/fortune/ChartGrid.vue';
import CrystalBall from 'components/fortune/CrystalBall.vue';
import BirdDraw from 'components/fortune/BirdDraw.vue';
import YearCard from 'components/fortune/YearCard.vue';
import DotGlyph from 'components/fortune/DotGlyph.vue';
import LedText from 'components/fortune/LedText.vue';
import TitleBoard from 'components/fortune/TitleBoard.vue';
import DotSurface from 'components/fortune/DotSurface.vue';
import {
  nextTaipeiNewYear,
  now as twNow,
  rehearsalYear,
  syncTime,
  taipeiDay,
  taipeiYear,
} from 'src/utils/taipeiTime';
import CssFireworks from 'components/CssFireworks.vue';
import CosmicSky from 'components/fortune/CosmicSky.vue';
import { track } from 'src/utils/track';
import { canShareImage, captureEl, downloadFile, shareImage } from 'src/utils/share';
import { homePath, locale, t, type MessageKey } from 'src/i18n';

type Phase = 'free' | 'birth' | 'reveal' | 'bazi' | 'draw' | 'chart';
const TAP_HINT = ['free.tap0', 'free.tap1', 'free.tap2'] as const;

const store = useAppStore();
const stageRef = ref<HTMLElement | null>(null);
const gridRef = ref<InstanceType<typeof ChartGrid> | null>(null);
const ready = ref(false);
const loadError = ref('');
const phase = ref<Phase>('free');
const taps = ref(0);
let game: FortuneGame | null = null;
const moonTrack = () => game?.moonScreen() ?? null;

const { draft, daysIn } = useBirthDraft();
const route = useRoute();
const isBirth = computed(() => route.name === 'birth');
const birthPath = () => `${homePath()}birth`;
const palacePath = () => `${homePath()}palace`;
const isPalace = computed(() => route.name === 'palace');
const PALACE_PHASES: Phase[] = ['reveal', 'bazi', 'draw', 'chart'];

const router = useRouter();
const pageW = ref(375);
const pageH = ref(667);
let pageRO: ResizeObserver | null = null;
const gridW = computed(() =>
  Math.round(
    Math.min(pageW.value - 16, phase.value === 'chart' ? pageH.value - 225 : pageH.value * 0.6),
  ),
);
const cardK = computed(() => Math.min(1, (pageH.value - 210) / 452, (pageW.value - 24) / 270));
const moreGamesUrl = computed(() =>
  locale.value === 'en'
    ? 'https://pocket-fest.web-interactive.org/en'
    : 'https://pocket-fest.web-interactive.org/',
);
function kickMusic() {
  sound.unlock();
  sound.startMusic();
}
onMounted(() => window.addEventListener('pointerdown', kickMusic, true));
onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', kickMusic, true);
  sound.stopMusic();
});
function switchLang() {
  sound.tick();
  router.replace(locale.value === 'en' ? '/' : '/en/');
}
function startBirth() {
  sound.checkpoint();
  router.push(birthPath());
}

function leaveBirth() {
  if (window.history.state?.back) router.back();
  else router.replace(homePath());
}
watch(
  [isBirth, ready],
  ([b, r]) => {
    if (b && r) {
      phase.value = 'birth';
      game?.focus('street');
    } else if (!b && phase.value === 'birth') {
      phase.value = 'free';
      if (!isPalace.value) game?.goHome();
    }
  },
  { immediate: true },
);

const chart = ref<Chart | null>(null);
const selected = ref<number | null>(null);
const bazi = ref<Bazi | null>(null);
const revealed = ref<number[]>([]);

const baziShown = ref(false);
let flipTimers: number[] = [];
let showTimer = 0;
function startReveal(input: BirthInput) {
  store.setBirth(input);
  track('fortune_start', { has_hour: input.hour === null ? 'no' : 'yes' });
  chart.value = buildChart(input);
  bazi.value = buildBazi(input);
  baziShown.value = false;
  selected.value = null;
  revealed.value = [];
  phase.value = 'reveal';
  game?.focus('sky');
  game?.spell('2027', 0);
  flipTimers.forEach((id) => window.clearTimeout(id));
  const { ming } = chart.value;
  const FLIP = 140;
  flipTimers = Array.from({ length: 12 }, (_, k) =>
    window.setTimeout(
      () => {
        revealed.value = [...revealed.value, mod(ming - k, 12)];
        sound.tick();
        if (k % 4 === 3) game?.tapSky(0.2 + Math.random() * 0.6, 0.18);
      },
      400 + k * FLIP,
    ),
  );
  flipTimers.push(
    window.setTimeout(
      () => {
        if (phase.value !== 'reveal') return;
        sound.success();
        phase.value = 'bazi';
        game?.spell('★', 1);
      },
      400 + 12 * FLIP + 900,
    ),
  );
}
function beginReveal() {
  startReveal({
    year: draft.year,
    month: draft.month,
    day: Math.min(draft.day, daysIn.value),
    hour: draft.hour,
    gender: draft.gender ?? 'M',
  });
  router.replace(palacePath());
}

function onJiao() {
  baziShown.value = true;
  game?.tapSky(0.5, 0.2);
  setTimeout(() => {
    if (phase.value === 'bazi') phase.value = 'draw';
  }, 4200);
}

const cardOpen = ref(false);
const lot = computed(() => (chart.value && bazi.value ? drawLot(chart.value, bazi.value) : ''));
const meme = computed(() =>
  chart.value && bazi.value
    ? memeCard(chart.value, yearFortune(chart.value, 2027), bazi.value, lot.value)
    : null,
);
const cardRef = ref<InstanceType<typeof YearCard> | null>(null);
const cardFlipped = ref(false);
const shareable = canShareImage();
const shareKey = ref<MessageKey>(shareable ? 'btn.share' : 'btn.copy');
const sharing = ref(false);
let shot: Promise<File> | null = null;
function prepareShot() {
  const card = cardRef.value;
  const el = card?.shotEl();
  if (shot || !card || !el) return;
  const p = card.settled().then(() =>
    captureEl(el, '2027-persona.png', {
      pad: 60,
    }),
  );
  shot = p;
  p.catch(() => {
    if (shot === p) shot = null;
  });
}
function openCard() {
  cardOpen.value = true;
  cardFlipped.value = false;
  shot = null;
  game?.spell('2027', 1);
}
async function backToCard() {
  cardFlipped.value = true;
  phase.value = 'draw';
  await nextTick();
  cardRef.value?.flip();
  prepareShot();
}
function onCardFlipped() {
  track('card_open', { lot: lot.value, job: meme.value?.job.title });
  cardFlipped.value = true;
  game?.spell('★', 2);
  prepareShot();
}
function toChart() {
  track('chart_view');
  phase.value = 'chart';
  selected.value = chart.value?.ming ?? null;
  game?.focus('street');
}

const liu = computed(() => (chart.value ? yearFortune(chart.value, 2027) : null));
const palaceInfo = computed(() => PALACE_INFO[chart.value!.palaces[selected.value!].name]);
const selLine = computed(() => palaceLine(chart.value!, selected.value!));
const mingLine = computed(() => palaceLine(chart.value!, chart.value!.ming));
const lunarText = computed(() => {
  const l = chart.value!.lunar;
  return t('chart.lunar', { leap: l.leap ? t('chart.leap') : '', m: l.month, d: l.day });
});
function selectPalace(b: number) {
  selected.value = selected.value === b ? null : b;
  sound.tick();
}
const starPop = ref<{ name: string; icon: string; color: string; line: string } | null>(null);
function showStar(name: string) {
  const s = STAR_INFO[name];
  if (!s) return;
  starPop.value = { name: starName(name), icon: s.icon, color: s.color, line: starLine(name) };
  sound.success();
}
async function share() {
  if (sharing.value || !meme.value) return;
  const text = meme.value.shareText;
  const url = `${window.location.origin}${homePath()}`;
  sharing.value = true;
  try {
    prepareShot();
    const file = shot ? await shot.catch(() => null) : null;
    if (shareable && file) {
      const result = await shareImage(file, text, url);
      if (result === 'shared') track('share', { method: 'image' });
      if (result !== 'failed') return;
    }
    const copied = await navigator.clipboard.writeText(`${text}\n${url}`).then(
      () => true,
      () => false,
    );
    if (file) downloadFile(file);
    if (file || copied) track('share', { method: 'download_copy' });
    if (copied) shareKey.value = file ? 'btn.copied' : 'btn.textCopied';
  } catch {
  } finally {
    sharing.value = false;
  }
}
function goHome() {
  sound.tick();
  shot = null;
  cardFlipped.value = false;
  cardOpen.value = false;
  selected.value = null;
  router.replace(homePath());
}
function restart() {
  shot = null;
  cardFlipped.value = false;
  chart.value = null;
  bazi.value = null;
  baziShown.value = false;
  cardOpen.value = false;
  selected.value = null;
  router.push(birthPath());
}

const nye = ref<{ mode: 'real' | 'rehearsal'; n: number; happy: boolean; year: number } | null>(
  null,
);
const SHOW_SECONDS = 8 * 60;
let nyeTarget = 0;
let nyeTimer = 0;
let nyeEnd = 0;
let realDone = 0;
const clockNow = () => (nye.value?.mode === 'rehearsal' ? Date.now() : twNow());

function startNye(mode: 'real' | 'rehearsal') {
  if (nye.value && !(mode === 'real' && nye.value.mode === 'rehearsal')) return;
  const target = nextTaipeiNewYear();
  nyeTarget = mode === 'rehearsal' ? Date.now() + 10000 : target;
  nye.value = {
    mode,
    n: 11,
    happy: false,
    year: mode === 'rehearsal' ? rehearsalYear() : taipeiYear(target + 1000),
  };
  sound.unlock();
}
function nyeTick() {
  const tNow = twNow();
  const rem = nextTaipeiNewYear(tNow) - tNow;
  if (!nye.value && rem <= 10500 && realDone !== nextTaipeiNewYear(tNow)) {
    realDone = nextTaipeiNewYear(tNow);
    startNye('real');
  }
  const s = nye.value;
  if (!s || !game) return;
  if (!s.happy) {
    const left = nyeTarget - clockNow();
    const n = Math.max(0, Math.ceil(left / 1000));
    if (n !== s.n) {
      s.n = n;
      if (n > 0) {
        sound.tick();
        game.setMarquee(t('nye.count', { n }), true);
      }
    }
    if (left <= 0) {
      s.happy = true;
      game.setMarquee(t('nye.happy', { y: s.year }));
      game.grandShow(SHOW_SECONDS);
      game.spell(String(s.year), 0);
      nyeEnd = performance.now() + SHOW_SECONDS * 1000;
    }
  } else if (performance.now() > nyeEnd) {
    game.setMarquee(t('marquee.text'));
    nye.value = null;
  }
}

let moonTimer = 0;
function showTowerDay(day: number) {
  game?.setTowerDay(((day % 7) + 7) % 7);
}

let ptr: {
  id: number;
  x: number;
  y: number;
  t: number;
  moved: boolean;
  long?: boolean;
} | null = null;
let pressTimer = 0;
function onDown(e: PointerEvent) {
  if (!game || ptr) return;
  sound.unlock();
  capture(e);
  ptr = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
  window.clearTimeout(pressTimer);
  const r = stageRef.value!.getBoundingClientRect();
  const sx = (e.clientX - r.left) / r.width;
  const sy = (e.clientY - r.top) / r.height;
  const p0 = ptr;
  pressTimer = window.setTimeout(() => {
    if (ptr !== p0 || p0.moved || !game?.hitTower(sx, sy)) return;
    p0.long = true;
    startNye('rehearsal');
  }, 800);
}
function onMove(e: PointerEvent) {
  if (!game || !ptr || e.pointerId !== ptr.id) return;
  const dx = e.clientX - ptr.x;
  const dy = e.clientY - ptr.y;
  if (!ptr.moved && Math.hypot(dx, dy) < 10) return;
  ptr.moved = true;
  window.clearTimeout(pressTimer);
  if (Math.abs(dx) > Math.abs(dy)) {
    game.orbit(e.clientX - ptr.x);
    ptr.x = e.clientX;
  }
}
function onUp(e: PointerEvent) {
  if (!game || !ptr || e.pointerId !== ptr.id) return;
  const tap = !ptr.moved && !ptr.long && performance.now() - ptr.t < 400;
  window.clearTimeout(pressTimer);
  ptr = null;
  if (!tap) return;
  const r = stageRef.value!.getBoundingClientRect();
  const sx = (e.clientX - r.left) / r.width;
  const sy = (e.clientY - r.top) / r.height;
  game.tapSky(sx, sy);
  if (phase.value === 'free') {
    taps.value += 1;
  }
}

let raf = 0;
function loop() {
  raf = requestAnimationFrame(loop);
}

watch(locale, () => {
  if (!nye.value) game?.setMarquee(t('marquee.text'));
});

onMounted(async () => {
  syncTime();
  nyeTimer = window.setInterval(nyeTick, 100);
  pageRO = new ResizeObserver(([e]) => {
    pageW.value = e.contentRect.width;
    pageH.value = e.contentRect.height;
  });
  if (stageRef.value) pageRO.observe(stageRef.value);
  const detected = detectQuality();
  store.webgl2 = detected.webgl2;
  if (!detected.webgl2) {
    loadError.value = t('load.noWebgl');
    return;
  }
  if (!store.quality) store.quality = detected.settings;
  try {
    game = await FortuneGame.create(stageRef.value!, store.quality, {});
    ready.value = true;
    sound.prepareMusic();
    game.setMarquee(t('marquee.text'));
    showTowerDay(taipeiDay());
    syncTime().then(() => {
      showTowerDay(taipeiDay());
      game?.setMoonTime(twNow());
    });
    moonTimer = window.setInterval(() => game?.setMoonTime(twNow()), 10 * 60 * 1000);
    (window as unknown as { game: FortuneGame }).game = game;
    loop();
  } catch (err) {
    loadError.value = t('load.fail');
    console.error(err);
  }
});

onBeforeUnmount(() => {
  window.clearInterval(nyeTimer);
  window.clearInterval(moonTimer);
  window.clearTimeout(pressTimer);
  pageRO?.disconnect();
  cancelAnimationFrame(raf);
  window.clearTimeout(showTimer);
  game?.dispose();
  game = null;
});

function palaceShow(on: boolean) {
  window.clearTimeout(showTimer);
  if (!on) return;
  const fire = () => {
    game?.tapSky(0.12 + Math.random() * 0.76, 0.1 + Math.random() * 0.22);
    showTimer = window.setTimeout(fire, 650 + Math.random() * 700);
  };
  showTimer = window.setTimeout(fire, 600);
}
watch(
  [isPalace, ready],
  ([p, r]) => {
    if (!r) return;
    palaceShow(p);
    if (p && !PALACE_PHASES.includes(phase.value)) {
      if (store.birth) startReveal(store.birth);
      else router.replace(birthPath());
    } else if (!p && PALACE_PHASES.includes(phase.value)) {
      flipTimers.forEach((id) => window.clearTimeout(id));
      phase.value = 'free';
      if (!isBirth.value) game?.goHome();
    }
  },
  { immediate: true },
);

defineExpose({ phase, draft, beginReveal });
</script>

<style scoped>
.year-title {
  font-family: var(--led-font);
  font-size: 4.2rem;
  font-weight: 900;
  color: #ffd36b;
  text-shadow:
    0 0 24px rgb(255 211 107 / 70%),
    0 2px 0 rgb(58 24 99 / 85%);
  letter-spacing: 0.08em;
}
.title-line,
.hint-big {
  color: #fff4fb;
}
.year-title.small {
  font-size: 3.4rem;
}
.title-line {
  font-size: 1.8rem;
  font-weight: 900;
  letter-spacing: 0.3em;
  text-shadow: var(--cute-shadow);
}
.hint-big {
  max-width: 92%;
  font-size: 1.25rem;
  line-height: 1.3;
  font-weight: 900;
  text-shadow: var(--cute-shadow);
  animation: bob 1s ease-in-out infinite alternate;
}
.tap-finger {
  left: calc(83% - 3.5rem);
  top: calc(48% - 3.5rem);
  width: 7rem;
  height: 7rem;
}
.tap-finger .hand {
  position: absolute;
  left: calc(50% - 1.25rem);
  top: 50%;
  width: 2.6rem;
  height: 3.1rem;
  overflow: visible;
  animation: finger-press 1.2s ease-in-out infinite;
}
@keyframes finger-press {
  0%,
  100% {
    transform: translate(0, 10px);
  }
  35%,
  55% {
    transform: translate(0, 0) scale(0.92);
  }
}
.tap-finger .ripple {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 3.2rem;
  height: 3.2rem;
  margin: -1.6rem 0 0 -1.6rem;
  border: 3px solid var(--c-primary);
  border-radius: 50%;
  opacity: 0;
  animation: finger-ripple 1.2s ease-out infinite;
}
.tap-finger .ripple-2 {
  animation-delay: 0.15s;
  border-color: #fff;
}
@keyframes finger-ripple {
  0%,
  35% {
    opacity: 0;
    transform: scale(0.3);
  }
  40% {
    opacity: 1;
  }
  100% {
    opacity: 0;
    transform: scale(1.4);
  }
}
.tap-star {
  width: 26px;
  height: 26px;
  overflow: visible;
  animation: star-twinkle 2.2s ease-in-out infinite;
}
.tap-star .core {
  fill: #e4ecff;
  filter: drop-shadow(0 0 3px rgb(200 215 255 / 90%));
  transition: fill 0.3s;
}
.tap-star .spark {
  fill: #ffe08a;
  opacity: 0;
  transform: scale(0.2);
  transform-box: view-box;
  transform-origin: center;
  transition:
    opacity 0.35s,
    transform 0.5s cubic-bezier(0.2, 1.8, 0.4, 1);
}
.tap-star.on {
  animation: star-glint 1.6s ease-in-out infinite;
}
.tap-star.on .core {
  fill: #fff4c2;
  filter: drop-shadow(0 0 4px #ffd36b);
}
.tap-star.on .spark {
  opacity: 1;
  transform: scale(1);
  filter: drop-shadow(0 0 2px #ffb020);
}
@keyframes star-twinkle {
  0%,
  100% {
    opacity: 0.35;
    transform: scale(0.8);
  }
  50% {
    opacity: 0.9;
    transform: scale(1);
  }
}
@keyframes star-glint {
  0%,
  100% {
    opacity: 1;
    transform: rotate(0deg) scale(1);
  }
  50% {
    opacity: 0.8;
    transform: rotate(22deg) scale(0.92);
  }
}
.go-btn {
  padding: 12px 24px;
  border-radius: 999px;
  background: var(--btn-dots), var(--btn-red);
  border: 3px solid var(--btn-edge);
  color: #fff;
  text-shadow: var(--btn-text-edge);
  box-shadow: var(--btn-shadow);
  font-size: clamp(1.25rem, 6.4vw, 1.6rem);
  font-weight: 900;
  letter-spacing: 0.08em;
  animation:
    go-in 0.6s cubic-bezier(0.3, 1.7, 0.5, 1) both,
    go-breathe 2s 0.6s ease-in-out infinite;
  white-space: nowrap;
}
.go-btn:active {
  animation-play-state: paused;
  translate: 0 4px;
  box-shadow: var(--btn-shadow-down);
}
@keyframes go-in {
  from {
    opacity: 0;
    transform: scale(0.2);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}
@keyframes go-breathe {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.08);
  }
}
@media (prefers-reduced-motion: reduce) {
  .go-btn {
    animation: none;
  }
}
.home-btn {
  width: 40px;
  height: 40px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  background: rgb(255 255 255 / 6%);
  border: 1.5px solid rgb(255 255 255 / 40%);
  color: rgb(255 255 255 / 90%);
  backdrop-filter: blur(2px);
}
.home-btn:active {
  background: rgb(255 255 255 / 16%);
}
.home-btn svg {
  width: 22px;
  height: 22px;
}
.lang-btn {
  isolation: isolate;
  width: 3.6rem;
  padding: 3px 0;
  text-align: center;
  border-radius: 999px;
  background: var(--c-second);
  border: 3px solid var(--btn-edge);
  color: #fff;
  text-shadow: var(--btn-text-edge);
  box-shadow: 0 3px 0 var(--btn-edge);
  font-size: 1.1rem;
  font-weight: 900;
}
.disclaimer {
  padding: 0 0 0.35rem 0.5rem;
  font-size: 0.6rem;
  font-weight: 400;
  line-height: 1.35;
  text-align: left;
  color: rgb(255 255 255 / 60%);
  text-shadow:
    0 0 2px #000,
    0 0 3px #000,
    0 0 5px rgb(0 0 0 / 80%);
  -webkit-text-stroke: 0;
}
.disclaimer a {
  color: inherit;
  text-decoration: none;
}
.drag-hint {
  font-size: 0.8rem;
  color: #e9e2ff;
  text-shadow: var(--cute-shadow);
}
@keyframes hint-bob {
  to {
    transform: translateY(-3px) rotate(-3deg);
  }
}
.center-glyph {
  font-size: 3.4rem;
}
.flyer-glyph {
  font-size: 1.3em;
}
.pop-glyph {
  font-size: 4.5rem;
}
.card-fit {
  transition: transform 0.5s cubic-bezier(0.3, 1.2, 0.5, 1);
}
.card-fit.pre {
  transform: translateY(84px);
}
.card-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(16.5rem, calc(100% - 48px));
  margin-top: 12px;
  opacity: 0;
  transform: translateY(20px);
  transition: all 0.4s 0.3s;
  pointer-events: none;
}
.card-actions > * {
  position: relative;
  display: block;
  width: 100%;
  text-align: center;
  text-decoration: none;
}
.card-actions.show {
  opacity: 1;
  transform: none;
  pointer-events: auto;
}
.card-actions .go-btn,
.card-actions .ghost-btn {
  padding: 7px 16px;
  font-size: 1.1rem;
}
.ghost-btn {
  font-size: 1.25rem;
  white-space: nowrap;
  padding: 9px 16px;
  border-radius: 999px;
  background: var(--c-second);
  border: 3px solid var(--btn-edge);
  color: #fff;
  text-shadow: var(--btn-text-edge);
  box-shadow: var(--btn-shadow);
  font-weight: 900;
}
.board {
  transition: transform 0.5s;
}
.center-big {
  font-size: 2rem;
  font-weight: 900;
  color: #ffd36b;
}
.center-big small {
  font-size: 0.9rem;
  color: rgb(255 255 255 / 85%);
}
.center-star {
  font-size: 1.05rem;
  font-weight: 900;
  color: #ffd36b;
  text-align: center;
}
.bazi {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
}
.pillars {
  display: flex;
  gap: 4px;
}
.pillar {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2px 5px;
  border-radius: 6px;
  background: rgb(255 211 107 / 15%);
  animation: flipin 0.5s both;
}
.pillar small {
  font-size: 0.55rem;
  color: rgb(255 255 255 / 85%);
}
.pillar b {
  font-size: 0.95rem;
  line-height: 1.1;
}
.bars {
  width: 90%;
}
.bar {
  display: flex;
  align-items: center;
  gap: 3px;
  font-size: 0.6rem;
}
.bar i {
  height: 5px;
  border-radius: 3px;
  background: #ffd36b;
  animation: grow 0.6s both;
}
.bazi-line {
  font-size: 0.7rem;
  font-weight: 900;
}
.sheet {
  margin-top: 6px;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgb(10 14 30 / 88%);
  border: 1.5px solid rgb(255 211 107 / 50%);
  animation: pop 0.3s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.sheet-job {
  margin: 2px 0;
  font-size: 0.85rem;
  font-weight: 900;
}
.sheet-job b {
  color: #c4b0ff;
}
.sheet-job .ai-高危 {
  color: #ff5a5a;
}
.sheet-job .ai-安全 {
  color: #8ef0a8;
}
.sheet-job small {
  color: rgb(255 255 255 / 85%);
}
.sheet-title {
  font-weight: 900;
  color: #ffd36b;
}
.sheet-line {
  font-size: 1.15rem;
  font-weight: 900;
}
.actions {
  display: flex;
  gap: 6px;
  margin-top: 6px;
}
.actions button.hot {
  background: var(--btn-dots), var(--btn-red);
  color: #fff;
  text-shadow: var(--btn-text-edge);
}
.actions button {
  flex: 1;
  padding: 7px 0;
  border-radius: 999px;
  background: var(--c-second);
  border: 3px solid var(--btn-edge);
  color: #fff;
  text-shadow: var(--btn-text-edge);
  box-shadow: 0 4px 0 var(--btn-edge);
  font-weight: 900;
  font-size: 1.2rem;
}
.countdown {
  position: absolute;
  left: 50%;
  top: 22%;
  transform: translateX(-50%);
  z-index: 30;
  font-size: 6rem;
  font-weight: 900;
  color: #ffd36b;
  text-shadow: 0 2px 0 #1a0b3a;
  pointer-events: none;
  animation: pop 1s ease-out infinite;
}
.launch-hint {
  position: absolute;
  left: 50%;
  top: 30%;
  transform: translateX(-50%);
  z-index: 30;
  text-align: center;
  font-size: 1.4rem;
  font-weight: 900;
  pointer-events: none;
  text-shadow: var(--cute-shadow);
}
.swipe-up {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  height: 50px;
}
.swipe-up i {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #ffd36b;
  box-shadow: 0 0 10px #ffd36b;
  animation: swipe 1s ease-in-out infinite;
}
.swipe-up i:nth-child(2) {
  animation-delay: 0.12s;
}
.swipe-up i:nth-child(3) {
  animation-delay: 0.24s;
}
.aim {
  position: absolute;
  left: 50%;
  top: 28%;
  width: 120px;
  height: 120px;
  transform: translate(-50%, -50%);
  z-index: 30;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}
.aim .ring-in {
  position: absolute;
  inset: 40px;
  border-radius: 50%;
  border: 3px solid #ffd36b;
  box-shadow: 0 0 14px #ffd36b;
}
.aim .ring-out {
  position: absolute;
  inset: calc(40px - (1 - var(--k)) * 40px);
  border-radius: 50%;
  border: 3px dotted #fff;
}
.aim p {
  font-size: 1.3rem;
  font-weight: 900;
  text-shadow: var(--cute-shadow);
}
.grade {
  position: absolute;
  left: 50%;
  top: 40%;
  transform: translateX(-50%);
  z-index: 35;
  font-size: 2rem;
  font-weight: 900;
  pointer-events: none;
  text-shadow: var(--cute-shadow);
  animation: pop 0.4s cubic-bezier(0.3, 1.6, 0.5, 1);
}
.grade.perfect {
  color: #ffd36b;
}
.grade.good {
  color: #6dffb0;
}
.grade.meh {
  color: rgb(255 255 255 / 85%);
}
.flyer {
  position: absolute;
  z-index: 36;
  padding: 4px 10px;
  border-radius: 10px;
  background: rgb(10 14 30 / 90%);
  border: 2px solid #ffd36b;
  font-weight: 900;
  white-space: nowrap;
  pointer-events: none;
  transition: all 0.6s cubic-bezier(0.5, 0, 0.3, 1);
  box-shadow: 0 0 16px rgb(255 211 107 / 60%);
}
.overlay {
  background: rgb(5 8 20 / 88%);
}
.star-pop {
  position: absolute;
  left: 50%;
  top: 35%;
  transform: translate(-50%, -50%);
  z-index: 50;
  padding: 16px 26px;
  border-radius: 16px;
  text-align: center;
  background: rgb(10 14 30 / 95%);
  border: 2px solid #ffd36b;
  font-weight: 900;
  animation: pop 0.35s cubic-bezier(0.3, 1.6, 0.5, 1);
}
@keyframes bob {
  to {
    transform: translateY(-6px);
  }
}
@keyframes pulse {
  to {
    filter: brightness(1.15);
    scale: 1.05;
  }
}
@keyframes pop {
  from {
    transform: translateX(-50%) scale(0.3);
    opacity: 0;
  }
}
@keyframes swipe {
  0% {
    transform: translateY(20px);
    opacity: 0;
  }
  50% {
    opacity: 1;
  }
  100% {
    transform: translateY(-30px);
    opacity: 0;
  }
}
@keyframes flipin {
  from {
    transform: rotateY(90deg);
    opacity: 0;
  }
}
@keyframes grow {
  from {
    width: 0;
  }
}
.go-btn,
.ghost-btn,
.actions button {
  position: relative;
  isolation: isolate;
}
</style>
