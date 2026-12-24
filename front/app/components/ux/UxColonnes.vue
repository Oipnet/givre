<script setup lang="ts">
/** Blocs l'un sous l'autre sur téléphone, en colonnes sur grand écran. Dans un UxEcran `large`. */
</script>

<template>
  <div class="flex flex-col gap-3.5 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(20rem,1fr))] lg:items-start lg:gap-6">
    <slot />
  </div>
</template>
