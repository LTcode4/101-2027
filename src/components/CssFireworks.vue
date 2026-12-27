<template>
  <div class="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
    <div
      v-for="b in bursts"
      :key="b.id"
      class="burst"
      :style="{ left: `${b.x}%`, top: `${b.y}%`, '--c': b.color, '--s': `${b.size}rem` }">
      <i
        v-for="k in 14"
        :key="k"
        :style="{ '--a': `${(k / 14) * 360}deg`, '--d': `${b.delay}s` }" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = withDefaults(defineProps<{ rate?: number; top?: number }>(), { rate: 650, top: 45 });

interface Burst {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  delay: number;
}
const COLORS = ['#ffd36b', '#ff6fb5', '#2f8be6', '#3fae5a', '#e3002c', '#9b7bff', '#ffffff'];
const bursts = ref<Burst[]>([]);
let id = 0;
let timer = 0;

function spawn() {
  id += 1;
  bursts.value.push({
    id,
    x: 10 + Math.random() * 80,
    y: 5 + Math.random() * props.top,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    size: 3 + Math.random() * 4,
    delay: 0,
  });
  if (bursts.value.length > 8) bursts.value.shift();
}

onMounted(() => {
  spawn();
  timer = window.setInterval(spawn, props.rate);
});
onBeforeUnmount(() => window.clearInterval(timer));
</script>

<style scoped>
.burst {
  position: absolute;
  width: 0;
  height: 0;
}
.burst i {
  position: absolute;
  left: 0;
  top: 0;
  width: 0.4rem;
  height: 0.4rem;
  margin: -0.2rem;
  border-radius: 50%;
  background: var(--c);
  box-shadow: 0 0 6px var(--c);
  animation: fly 1.8s cubic-bezier(0.1, 0.8, 0.3, 1) var(--d) both;
}
@keyframes fly {
  0% {
    transform: rotate(var(--a)) translateX(0) scale(1.4);
    opacity: 1;
  }
  70% {
    opacity: 1;
  }
  100% {
    transform: rotate(var(--a)) translateX(var(--s)) translateY(1rem) scale(0.3);
    opacity: 0;
  }
}
</style>
