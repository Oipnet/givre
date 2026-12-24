<script setup lang="ts">
/** Ne montre son contenu que sur téléphone ou que sur grand écran, sans changer la mise en page autour. */
defineProps<{ sur: 'telephone' | 'ordinateur' | 'partout' }>()

const CLASSES = {
  telephone: 'contents lg:hidden',
  ordinateur: 'hidden lg:contents',
  partout: 'contents',
} as const
</script>

<template>
  <div :class="CLASSES[sur]">
    <slot />
  </div>
</template>
