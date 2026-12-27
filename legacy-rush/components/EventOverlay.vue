<template>
  <!-- 事件卡：不攔截觸控，玩家照樣用同一隻手指拖曳逃脫 -->
  <div class="overlay pointer-events-none absolute inset-0 z-30" :class="{ spooky, egg: !!ev.egg }">
    <div
      class="panel dot-panel absolute inset-x-0 top-24 mx-auto w-max max-w-[18rem] px-4 py-2 text-center text-white"
      :style="{ '--panel-shadow': accent }">
      <p class="text-title font-black" :style="{ color: accent }">{{ text }}</p>
      <template v-if="escape && hint">
        <p class="text-body font-black text-gold">{{ hint }}</p>
        <div class="bars mt-1">
          <div class="bar go"><i :style="{ width: `${escape.progress * 100}%` }" /></div>
          <div class="bar time"><i :style="{ width: `${escape.timeLeft * 100}%` }" /></div>
        </div>
      </template>
    </div>

    <!-- 逃脫方向箭頭（繞著角色） -->
    <div
      v-if="escape"
      class="escape-ring absolute left-1/2 top-1/2"
      :style="{ '--a': `${escape.angle}rad` }">
      <div class="arrow">
        <span v-for="k in 3" :key="k" :style="{ animationDelay: `${k * 0.12}s` }">▲</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import type { ActiveEvent, HudState } from 'src/game/NyeGame';
import { escapeOf } from 'src/game/events';

const props = defineProps<{ ev: ActiveEvent; escape: HudState['escape'] }>();

const text = computed(() => props.ev.def?.text ?? props.ev.egg?.text ?? '');
const hint = computed(() => (props.ev.def ? escapeOf(props.ev.def).hint : ''));
const spooky = computed(() => props.ev.def?.actor === 'ghost' || props.ev.def?.actor === 'cat');
const accent = computed(() => (props.ev.egg ? '#ff6fb5' : spooky.value ? '#9b7bff' : '#ffd36b'));
</script>

<style scoped>
.overlay.spooky {
  background: radial-gradient(circle, transparent 40%, rgb(40 20 80 / 45%));
}
.overlay.egg {
  background: radial-gradient(circle, transparent 35%, rgb(80 10 50 / 45%));
}
.panel {
  animation: drop 0.3s cubic-bezier(0.3, 1.5, 0.5, 1);
}
.bars {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.bar {
  height: 7px;
  background-image: radial-gradient(circle, rgb(255 255 255 / 18%) 45%, transparent 50%);
  background-size: 4px 4px;
}
.bar i {
  display: block;
  height: 100%;
  transition: width 0.1s linear;
}
.bar.go i {
  background-image: radial-gradient(circle, #ffd36b 45%, transparent 50%);
  background-size: 4px 4px;
}
.bar.time {
  height: 4px;
}
.bar.time i {
  background-image: radial-gradient(circle, #ff6fb5 45%, transparent 50%);
  background-size: 4px 4px;
}
.escape-ring {
  width: 0;
  height: 0;
  transform: rotate(var(--a));
}
.arrow {
  position: absolute;
  left: 0;
  top: -96px;
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  transform: translateX(-50%);
  color: #ffd36b;
  font-size: 2.4rem;
  line-height: 0.8;
  text-shadow:
    0 0 10px rgb(255 211 107 / 80%),
    0 2px 0 #000;
}
.arrow span {
  animation: chase 0.6s infinite;
}
@keyframes chase {
  0%,
  100% {
    opacity: 0.25;
  }
  50% {
    opacity: 1;
  }
}
@keyframes drop {
  from {
    opacity: 0;
    transform: translateY(-20px);
  }
}
</style>
