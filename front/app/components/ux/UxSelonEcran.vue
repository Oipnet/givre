<script setup lang="ts">
/** Ne montre son contenu que sur téléphone ou que sur grand écran, sans changer la mise en page autour. */
defineProps<{ sur: 'telephone' | 'ordinateur' }>()
</script>

<template>
  <div :class="sur === 'telephone' ? 'contents lg:hidden' : 'hidden lg:contents'">
    <slot />
  </div>
</template>
