<template>
  <div
    class="card-wrap"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @pointerleave="up">
    <div
      class="card"
      :class="{ flipped }"
      :style="{ transform: `rotateY(${(flipped ? 180 : 0) + tiltY}deg) rotateX(${tiltX}deg)` }">
      <div class="face front">
        <p class="lot">{{ lotName(lot) }}</p>
        <CardDeco kind="sheep" class="front-sheep" :dot="2" />
        <p class="big"><LedText text="2027" :rows="11" /></p>
        <div class="tap"><TapFinger v-if="!flipped" class="tap-at" /></div>
      </div>

      <div ref="shotRef" class="face back">
        <div class="nebula" />
        <DotShape :parts="TOWER_ART" :step="3.2" class="tower" />
        <div class="top-row">
          <span class="rarity" :class="meme.rarity.replace('+', 'p')">{{ lotName(lot) }}</span>
          <span class="year">{{ t('card.head') }}</span>
        </div>
        <div class="hero">
          <p class="persona" :style="fitLine(meme.persona, 22, 1.3)">{{ meme.persona }}</p>
        </div>
        <div class="lucky">
          <div class="lk">
            <small>{{ t('card.color') }}</small>
            <b :style="fit(meme.lucky.color, 2)"
              ><i class="swatch" :style="{ background: meme.lucky.hex }" />{{ meme.lucky.color }}</b
            >
          </div>
          <div class="lk">
            <small>{{ t('card.dir') }}</small
            ><b :style="fit(meme.lucky.dir)">{{ meme.lucky.dir }}</b>
          </div>
          <div class="lk">
            <small>{{ t('card.decor') }}</small
            ><b :style="fit(meme.lucky.decor)">{{ meme.lucky.decor }}</b>
          </div>
          <div class="lk">
            <small>{{ t('card.food') }}</small
            ><b :style="fit(meme.lucky.food)">{{ meme.lucky.food }}</b>
          </div>
        </div>
        <div class="job" :class="`lv-${meme.job.key}`">
          <p class="job-title">
            <small>{{ t('card.best') }}</small
            ><span :style="fitLine(meme.job.title, 20, 1.05)">{{ meme.job.title }}</span>
          </p>
          <div class="ai-head">
            <span class="ai-label">{{ t('card.ai') }}</span>
            <b class="ai-num">{{ aiShown }}<small>%</small></b>
            <span class="lv">{{ meme.job.level }}</span>
          </div>
        </div>
        <div class="watermark" aria-hidden="true">
          <CardDeco kind="taiwan" class="wm-tw" color="#ffd36b" :dot="1.6" />
          <span>2027<br />{{ t('card.wm') }}<br />101</span>
        </div>
        <ul class="areas">
          <li v-for="a in meme.areas" :key="a.label">
            <i>{{ a.label }}</i
            ><b :class="a.rate">{{ t(`card.r_${a.rate}`) }}</b
            ><span>{{ a.text }}</span>
          </li>
        </ul>
        <img
          v-if="avatarSrc"
          class="hero-sheep"
          :class="{ pop: flipped && !done, done }"
          :src="avatarSrc"
          alt="" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import type { MemeCard } from 'src/fortune/meme';
import { TOWER_ART } from 'src/game/dots';
import { renderAvatar } from 'src/game/avatar';
import { sound } from 'src/game/sound';
import { capture } from 'src/utils/capture';
import DotShape from 'components/DotShape.vue';
import { t } from 'src/i18n';
import { lotName } from 'src/fortune/texts';
import LedText from './LedText.vue';
import CardDeco from './CardDeco.vue';
import TapFinger from './TapFinger.vue';

const emit = defineEmits<{ flipped: [] }>();

const flipped = ref(false);
const props = defineProps<{ meme: MemeCard; lot: string }>();
const aiShown = ref(0);
const SETTLE_MS = 2150;
let settleAt = Infinity;
const done = ref(false);
watch(flipped, (v) => {
  if (!v) return;
  settleAt = performance.now() + SETTLE_MS;
  const target = props.meme.job.ai;
  const t0 = performance.now() + 700;
  const tick = (now: number) => {
    if (done.value) return;
    const k = Math.max(0, Math.min(1, (now - t0) / 1200));
    aiShown.value = Math.round(target * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(tick);
    else if (target >= 60) sound.bonk();
  };
  requestAnimationFrame(tick);
});
const shotRef = ref<HTMLElement | null>(null);
const avatarSrc = computed(() => {
  const m = props.meme.mascot;
  try {
    return renderAvatar({ gender: m.gender, cat: m.cat, color: m.color, el: m.el });
  } catch {
    return '';
  }
});
const fit = (text: string, extra = 0) => {
  const n = text.length + extra;
  return n > 9
    ? { fontSize: `calc(${Math.max(0.66, 0.95 * (9 / n)).toFixed(2)} * var(--u))` }
    : undefined;
};
const fitLine = (text: string, max: number, size: number) => {
  const n = [...text].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 2 : 1), 0);
  return n > max ? { fontSize: `calc(${((size * max) / n).toFixed(2)} * var(--u))` } : undefined;
};
const tiltX = ref(0);
const tiltY = ref(0);
let drag: { x: number; y: number; moved: boolean } | null = null;

function down(e: PointerEvent) {
  e.stopPropagation();
  capture(e);
  drag = { x: e.clientX, y: e.clientY, moved: false };
}
function move(e: PointerEvent) {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 6) drag.moved = true;
  if (!flipped.value) return;
  tiltY.value = Math.max(-22, Math.min(22, dx * 0.25));
  tiltX.value = Math.max(-18, Math.min(18, -dy * 0.25));
}
function up() {
  if (!drag) return;
  const tap = !drag.moved;
  drag = null;
  tiltX.value = 0;
  tiltY.value = 0;
  if (tap && !flipped.value) {
    flipped.value = true;
    sound.success();
    setTimeout(() => {
      sound.bonk();
      emit('flipped');
    }, 900);
  }
}

defineExpose({
  flip: () => {
    flipped.value = true;
  },
  shotEl: () => shotRef.value,
  settled: async () => {
    await nextTick();
    const wait = Number.isFinite(settleAt) ? settleAt - performance.now() : SETTLE_MS;
    if (wait > 0) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, wait);
      });
    }
    done.value = true;
    aiShown.value = props.meme.job.ai;
    await nextTick();
    await shotRef.value
      ?.querySelector<HTMLImageElement>('.hero-sheep')
      ?.decode()
      .catch(() => {});
  },
});
</script>

<style scoped>
.card-wrap {
  --u: 14.4px;
  font-size: var(--u);
  perspective: 900px;
  width: 270px;
  height: 452px;
  touch-action: none;
}
.card {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.7s cubic-bezier(0.3, 1.3, 0.5, 1);
}
.card-wrap:active .card.flipped {
  transition: transform 0.08s linear;
}
.face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  border-radius: 18px;
  border: 3px solid #ffd36b;
  background:
    radial-gradient(circle, rgb(255 211 107 / 12%) 40%, transparent 45%) 0 0 / 6px 6px,
    linear-gradient(160deg, #5a0f1a, #1a0b2e);
  box-shadow: 0 0 30px rgb(255 211 107 / 35%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #fff;
  padding: 14px 16px;
  overflow: hidden;
}
.back {
  transform: rotateY(180deg);
  overflow: visible;
  padding-top: 10px;
  padding-bottom: 8px;
  justify-content: flex-start;
  gap: 4px;
  background:
    radial-gradient(circle, rgb(255 255 255 / 9%) 38%, transparent 42%) 0 0 / 5px 5px,
    linear-gradient(165deg, #2a0b3d, #0b1638 60%, #3d0b1a);
  -webkit-text-stroke-width: 0.035em;
}
.nebula {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  background: radial-gradient(1.5px 1.5px at 12% 18%, #fff, transparent),
    radial-gradient(1px 1px at 78% 12%, #fff, transparent),
    radial-gradient(1.5px 1.5px at 66% 46%, #ffe08a, transparent),
    radial-gradient(1px 1px at 22% 62%, #9fe8ff, transparent),
    radial-gradient(1.5px 1.5px at 88% 72%, #ffa8d8, transparent),
    radial-gradient(1px 1px at 40% 88%, #fff, transparent),
    radial-gradient(ellipse 70% 40% at 20% 30%, rgb(155 123 255 / 35%), transparent),
    radial-gradient(ellipse 60% 35% at 85% 75%, rgb(255 111 181 / 28%), transparent),
    radial-gradient(ellipse 50% 30% at 70% 15%, rgb(109 211 255 / 22%), transparent);
}
.tower {
  position: absolute;
  right: 6px;
  bottom: 56px;
  width: 90px;
  height: 120px;
  opacity: 0.2;
  pointer-events: none;
}
.top-row {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.rarity {
  padding: 1px 9px;
  border-radius: 6px;
  font-size: calc(0.9 * var(--u));
  color: #2a1050;
  background: #ffd84a;
}
.rarity.SSR {
  background: linear-gradient(135deg, #fff1a8, #ffc928 55%, #e0a800);
  color: #3a2300;
  box-shadow: 0 0 10px rgb(255 211 107 / 70%);
}
.rarity.SR {
  background: #e2a8ff;
  color: #2a1050;
}
.rarity.Rp {
  background: #7b4fd6;
  color: #fff;
}
.rarity.R {
  background: #6a6190;
  color: #fff;
}
.rarity.N {
  background: #55506a;
  color: #e4e0ee;
}
.year {
  color: #ffd84a;
  letter-spacing: 0.06em;
}
.hero {
  display: flex;
  flex-direction: column;
  align-items: center;
}
.persona {
  margin-top: 0;
  color: #fff;
  paint-order: stroke fill;
  -webkit-text-stroke: 0.16em #3a1863;
  font-size: calc(1.3 * var(--u));
  font-weight: 900;
  text-align: center;
  line-height: 1.15;
  text-shadow:
    0 0 14px rgb(255 211 107 / 70%),
    0 2px 0 rgb(58 24 99 / 85%);
}
.front-sheep {
  width: 120px;
  height: 120px;
  margin: 8px 0 4px;
  animation: bob 2.4s ease-in-out infinite;
}
@keyframes bob {
  50% {
    transform: translateY(-4px);
  }
}
.watermark {
  position: absolute;
  left: -2px;
  bottom: 128px;
  width: 118px;
  height: 118px;
  border-radius: 50%;
  border: 3px double rgb(255 211 107 / 28%);
  display: grid;
  place-items: center;
  text-align: center;
  color: rgb(255 211 107 / 30%);
  font-size: calc(0.78 * var(--u));
  font-weight: 900;
  line-height: 1.15;
  transform: rotate(-14deg);
  pointer-events: none;
}
.wm-tw {
  position: absolute;
  inset: 4px 14px;
  width: calc(100% - 28px);
  height: calc(100% - 8px);
  opacity: 0.4;
}
.watermark span {
  position: relative;
}
.areas {
  position: relative;
  z-index: 2;
  margin: auto 0 16px auto;
  padding: 0;
  list-style: none;
  width: 68%;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.areas li {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: calc(0.92 * var(--u));
  line-height: 1.25;
  color: #fff;
}
.areas b {
  flex: none;
  min-width: 1.9em;
  padding: 0 4px;
  border-radius: 999px;
  font-size: calc(0.76 * var(--u));
  text-align: center;
}
.areas b.good {
  background: #ffd84a;
  color: #2a1050;
}
.areas b.ok {
  background: #7b4fd6;
  color: #fff;
}
.areas b.bad {
  background: #ff5a6a;
  color: #fff;
}
.areas i {
  flex: none;
  min-width: 2.2em;
  font-style: normal;
  font-size: calc(0.8 * var(--u));
  color: #d4c6ff;
  text-align: right;
}
.areas span {
  white-space: nowrap;
  line-height: 1.15;
}
.lk small,
.job-title small,
.ai-label,
.areas i,
.areas b {
  -webkit-text-stroke-width: 0.02em;
}
:global(html[lang='en'] .areas) {
  width: 74%;
  gap: 2px;
}
:global(html[lang='en'] .areas li) {
  font-size: calc(0.76 * var(--u));
  gap: 4px;
}
:global(html[lang='en'] .areas i) {
  min-width: 3.9em;
  font-size: calc(0.68 * var(--u));
}
:global(html[lang='en'] .areas b) {
  font-size: calc(0.64 * var(--u));
  min-width: 2.9em;
}
:global(html[lang='en'] .areas span) {
  white-space: nowrap;
}
.hero-sheep {
  filter: drop-shadow(1.5px 0 0 #fff) drop-shadow(-1.5px 0 0 #fff) drop-shadow(0 1.5px 0 #fff)
    drop-shadow(0 -1.5px 0 #fff) drop-shadow(0 4px 4px rgb(0 0 0 / 50%));
  position: absolute;
  left: -52px;
  bottom: -20px;
  width: 138px;
  height: 161px;
  z-index: 5;
  pointer-events: none;
  transform-origin: 40% 100%;
  opacity: 0;
}
.hero-sheep.done {
  opacity: 1;
  animation: sheep-bob 2.6s ease-in-out infinite;
}
.hero-sheep.pop {
  animation:
    sheep-pop 0.7s 1.2s cubic-bezier(0.3, 1.6, 0.5, 1) both,
    sheep-bob 2.6s 2s ease-in-out infinite;
}
@keyframes sheep-pop {
  from {
    opacity: 0;
    transform: scale(0.2) translateY(30px);
  }
  to {
    opacity: 1;
    transform: none;
  }
}
@keyframes sheep-bob {
  0%,
  100% {
    opacity: 1;
    transform: none;
  }
  50% {
    opacity: 1;
    transform: translateY(-4px) rotate(-2deg);
  }
}
.lucky {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
}
.lk {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 3px 4px 4px;
  border-radius: 10px;
  border: 1.5px solid rgb(255 211 107 / 60%);
  background: rgb(30 12 70 / 75%);
  line-height: 1.15;
  min-width: 0;
}
.lk small {
  font-size: calc(0.74 * var(--u));
  color: #d4c6ff;
}
.lk b {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: calc(1 * var(--u));
  color: #ffd84a;
  white-space: nowrap;
}
.swatch {
  width: 0.8em;
  height: 0.8em;
  border-radius: 50%;
  border: 1.5px solid #fff;
  flex: none;
}
.job {
  width: 100%;
  padding: 3px 9px 4px;
  border-radius: 11px;
  border: 1.5px solid rgb(255 211 107 / 60%);
  background: rgb(30 12 70 / 75%);
}
.job-title {
  font-size: calc(1.05 * var(--u));
  text-align: center;
  color: #fff;
}
.job-title small {
  margin-right: 6px;
  font-size: calc(0.74 * var(--u));
  color: #d4c6ff;
  vertical-align: 2px;
}
.ai-head {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 8px;
}
.ai-label {
  font-size: calc(0.82 * var(--u));
  color: #d4c6ff;
}
.ai-num {
  line-height: 1;
  font-size: calc(1.45 * var(--u));
  color: #ffd84a;
}
.ai-num small {
  font-size: calc(0.7 * var(--u));
}
.lv {
  font-size: calc(0.78 * var(--u));
  align-self: center;
  margin-right: 5px;
  padding: 0 6px;
  border-radius: 4px;
  background: #ffd84a;
  color: #2a1050;
}
.lot {
  padding: 2px 10px;
  border-radius: 999px;
  background: #ffd84a;
  color: #2a1050;
  font-weight: 900;
}
.big {
  font-size: calc(3.4 * var(--u));
  font-weight: 900;
  color: #ffd36b;
  text-shadow: 0 2px 0 #1a0b3a;
}
.tap {
  position: relative;
  width: 5rem;
  height: 4.6rem;
  margin-top: 2px;
}
.tap-at {
  left: 50%;
  top: 1.6rem;
}
@keyframes blink {
  to {
    opacity: 0.35;
  }
}
@keyframes rainbow {
  to {
    background-position: 300% 0;
  }
}
@keyframes grow {
  from {
    width: 0;
  }
}
@keyframes shake {
  50% {
    transform: translateX(1px) rotate(-3deg);
  }
}
</style>
