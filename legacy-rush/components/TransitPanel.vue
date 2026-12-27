<template>
  <div
    class="absolute inset-0 z-30 flex flex-col justify-end bg-black/60 px-4 pb-5 text-white"
    @pointerdown.stop>
    <div class="panel dot-panel p-4 text-left" :style="{ '--panel-shadow': color }">
      <p class="text-[0.7rem] tracking-[0.3em] text-gold">第 {{ index }} 關完成！</p>
      <p class="mt-1 text-title font-black">下一關：{{ next.name }}</p>
      <p class="text-body text-white/60">{{ next.street }}</p>
      <p class="mt-3 text-body text-white/80">中間這段要怎麼過去？（會加上真實移動時間）</p>
      <div class="mt-2 flex flex-col gap-2">
        <button
          v-for="(o, i) in options"
          :key="o.id"
          class="opt flex items-center gap-3 rounded-2xl px-3 py-2 text-left"
          :style="{ animationDelay: `${i * 0.07}s` }"
          @click="$emit('choose', o)">
          <span class="icon">{{ ICON[o.id] }}</span>
          <span class="flex-1">
            <b class="block text-body">{{ o.label }}</b>
            <span class="block text-[0.7rem] leading-tight text-white/60">{{ o.desc }}</span>
          </span>
          <span class="font-mono text-body font-bold text-gold">{{ o.minutesLabel }}</span>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { StageDef, TransitOption } from 'src/game/routes';

defineProps<{ options: TransitOption[]; next: StageDef; index: number; color: string }>();
defineEmits<{ (e: 'choose', o: TransitOption): void }>();

const ICON: Record<TransitOption['id'], string> = {
  crowd: '🚶',
  alley: '🌀',
  bike: '🚲',
  wait: '🍵',
  taxi: '🚕',
};
</script>

<style scoped>
.panel {
  animation: anim-rise 0.45s cubic-bezier(0.3, 1.6, 0.5, 1) both;
}
.opt {
  border: 2px solid rgba(255, 255, 255, 0.25);
  background: rgba(255, 255, 255, 0.06);
  animation: anim-rise 0.4s cubic-bezier(0.3, 1.6, 0.5, 1) both;
}
.opt:active {
  transform: scale(0.97);
  border-color: var(--c-gold);
}
.icon {
  font-size: 1.5rem;
  width: 2rem;
  text-align: center;
}
</style>
