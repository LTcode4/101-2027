<template>
  <router-view />
</template>

<script setup lang="ts">
import { installSwipeGuard } from 'src/utils/swipeGuard';

installSwipeGuard();
</script>
