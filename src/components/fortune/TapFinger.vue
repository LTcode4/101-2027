<template>
  <span class="tap-finger" aria-hidden="true">
    <span class="ripple" />
    <span class="ripple ripple-2" />
    <svg class="hand" viewBox="-3 -3 46 54">
      <g fill="#000" stroke="#000" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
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
  </span>
</template>

<style scoped>
.tap-finger {
  position: absolute;
  width: 0;
  height: 0;
  pointer-events: none;
  z-index: 20;
}
.hand {
  position: absolute;
  left: -0.95rem;
  top: -0.1rem;
  width: 2.3rem;
  height: 2.75rem;
  overflow: visible;
  animation: finger-press 1.2s ease-in-out infinite;
}
@keyframes finger-press {
  0%,
  100% {
    transform: translate(0, 8px);
  }
  35%,
  55% {
    transform: translate(0, 0) scale(0.92);
  }
}
.ripple {
  position: absolute;
  left: -1.4rem;
  top: -1.4rem;
  width: 2.8rem;
  height: 2.8rem;
  border: 3px solid #ffd84a;
  border-radius: 50%;
  opacity: 0;
  animation: finger-ripple 1.2s ease-out infinite;
}
.ripple-2 {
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
</style>
