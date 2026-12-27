<template>
  <q-page class="night-sky relative flex h-full flex-col overflow-hidden text-white">
    <header class="relative z-10 flex items-center justify-between px-4 pt-4">
      <button class="text-body font-bold text-white/60" @click="router.push({ name: 'HomePage' })">
        ‹ 返回
      </button>
      <p class="text-title font-black tracking-widest">選捷運站</p>
      <span class="w-10" />
    </header>
    <p class="px-6 pt-1 text-center text-body text-white/60">點一個站 👇</p>

    <div class="map-wrap relative mx-3 mt-2 flex-1">
      <svg class="h-full w-full" :viewBox="VIEWBOX" preserveAspectRatio="xMidYMid meet">
        <g class="roads">
          <path v-for="(d, i) in roads" :key="i" :d="d.d" :stroke-width="d.w" />
        </g>
        <g v-for="r in ROUTES" :key="r.id" class="route" :class="{ on: r.id === sel.id }">
          <polyline
            v-for="(s, i) in r.stages"
            :key="i"
            :points="s.pts.map((p) => p.join(',')).join(' ')"
            :stroke="r.color" />
        </g>
        <!-- 101 -->
        <g transform="translate(22,15)">
          <circle r="70" class="pulse" />
          <rect x="-26" y="-26" width="52" height="52" fill="#ffd36b" />
          <text y="-60" class="label gold">台北 101</text>
        </g>
        <!-- 封站的 101/世貿站（彩蛋） -->
        <g transform="translate(-204,109)" class="closed" @click="closedTap">
          <circle r="34" />
          <text y="95" class="label small">R03 管制封站</text>
        </g>
        <g
          v-for="r in ROUTES"
          :key="`st-${r.id}`"
          :transform="`translate(${stationPos(r).join(',')})`"
          class="station"
          :class="{ on: r.id === sel.id }"
          @click="pick(r)">
          <circle r="62" :fill="r.color" />
          <circle r="40" fill="#fff" />
          <text y="14" class="code" :fill="r.color">{{ r.code }}</text>
          <text :y="r.id === 'R04' || r.id === 'R02' ? 125 : -82" class="label">
            {{ r.station }}
          </text>
        </g>
      </svg>
      <div
        v-if="toast"
        class="toast dot-panel absolute left-1/2 top-3 -translate-x-1/2 px-4 py-2 text-body">
        {{ toast }}
      </div>
    </div>

    <div
      class="card dot-panel relative mx-4 mb-4 mt-2 p-4 text-left"
      :style="{ '--panel-shadow': sel.color }">
      <div class="flex items-center gap-3">
        <span class="mrt-badge" :style="{ color: sel.color }">{{ sel.code }}</span>
        <div class="flex-1">
          <p class="text-title font-black leading-tight">{{ sel.station }}站</p>
          <p class="text-body" :style="{ color: sel.color }">
            {{ sel.line }}・{{ sel.stages.length }} 關
          </p>
        </div>
        <div class="text-right text-body">
          <p class="text-white/60">⚠️</p>
          <p class="text-gold">
            {{ '●'.repeat(sel.risk)
            }}<span class="text-white/20">{{ '●'.repeat(5 - sel.risk) }}</span>
          </p>
        </div>
      </div>
      <p class="mt-2 text-body text-white/80">{{ sel.blurb }}</p>
      <p class="mt-1 text-body text-white/60">🚇 排隊 {{ sel.queue }} 分・{{ sel.queueNote }}</p>
      <p v-if="store.best[sel.id]" class="mt-1 text-body text-gold">
        🏆 {{ formatClock(store.best[sel.id]!.clock) }}
        {{ '★'.repeat(store.best[sel.id]!.stars) }}
      </p>
      <button
        class="chubby-btn mt-3 w-full py-3 text-title font-black tracking-[0.3em] text-white"
        :style="{ background: sel.color }"
        @click="go">
        出發！
      </button>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';
import { ROUTES, RouteDef, routeById } from 'src/game/routes';
import { useAppStore } from 'src/stores/app-store';
import { formatClock } from 'src/game/score';
import { loadMapData } from 'src/game/map';
import { sound } from 'src/game/sound';

const router = useRouter();
const store = useAppStore();
const VIEWBOX = '-1500 -2150 2300 2500';
const sel = computed(() => routeById(store.routeId) ?? ROUTES[0]);
const roads = shallowRef<{ d: string; w: number }[]>([]);
const toast = ref('');

function stationPos(r: RouteDef) {
  const last = r.stages[r.stages.length - 1].pts.slice(-1)[0];
  return last;
}

function pick(r: RouteDef) {
  sound.tick();
  store.setRoute(r.id);
}

let toastTimer = 0;
function closedTap() {
  toast.value = '⛔ 封站中！';
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.value = '';
  }, 2200);
}

function go() {
  sound.unlock();
  router.push({ name: 'GamePage' });
}

onMounted(async () => {
  const data = await loadMapData();
  roads.value = data.roads
    .filter((r) => r[0] <= 3)
    .map(([kind, w, , c]) => {
      let d = `M${c[0]} ${c[1]}`;
      for (let i = 2; i < c.length; i += 2) d += `L${c[i]} ${c[i + 1]}`;
      return { d, w: kind <= 1 ? Math.max(10, w) : 5 };
    });
});
</script>

<style scoped>
.roads path {
  fill: none;
  stroke: rgba(255, 255, 255, 0.16);
  stroke-linecap: round;
}
.route polyline {
  fill: none;
  stroke-width: 16;
  stroke-dasharray: 2 26;
  stroke-linecap: round;
  opacity: 0.55;
}
.route.on polyline {
  stroke-width: 30;
  stroke-dasharray: 2 40;
  opacity: 1;
  animation: march 1.2s linear infinite;
}
@keyframes march {
  to {
    stroke-dashoffset: -42;
  }
}
.station {
  cursor: pointer;
  transition: transform 0.2s;
}
.station.on circle:first-child {
  stroke: #fff;
  stroke-width: 14;
}
.code {
  font:
    700 36px 'Fredoka',
    sans-serif;
  text-anchor: middle;
}
.label {
  font:
    900 64px 'Noto Sans TC',
    sans-serif;
  fill: #fff;
  text-anchor: middle;
  paint-order: stroke;
  stroke: #000;
  stroke-width: 14px;
}
.label.small {
  font-size: 44px;
  fill: rgba(255, 255, 255, 0.6);
}
.label.gold {
  fill: #ffd36b;
}
.pulse {
  fill: rgba(255, 211, 107, 0.25);
  animation: pulse 1.6s ease-in-out infinite;
  transform-box: fill-box;
  transform-origin: center;
}
@keyframes pulse {
  50% {
    transform: scale(1.6);
    opacity: 0.2;
  }
}
.closed circle {
  fill: #444;
  stroke: #e3002c;
  stroke-width: 8;
  stroke-dasharray: 10 8;
}
.toast {
  white-space: nowrap;
  z-index: 5;
}
.card {
  animation: anim-rise 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) both;
}
</style>
