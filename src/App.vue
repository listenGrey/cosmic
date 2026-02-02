<template>
  <div class="app-wrapper">
    <router-view />
  </div>
</template>

<script setup lang="ts">
</script>

<style scoped>
.app-wrapper {
  min-height: 100vh;
  background: linear-gradient(to bottom, #f0f4f8, #d9e2ec);
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
</style>
