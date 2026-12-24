<script setup lang="ts">
const { niveau = 'corps' } = defineProps<{
  niveau?: 'titre' | 'corps' | 'discret'
}>()

const styles = {
  titre: { balise: 'h1', classe: 'text-3xl font-semibold' },
  corps: { balise: 'p', classe: 'text-lg' },
  discret: { balise: 'p', classe: 'text-base text-discret' },
} as const
</script>

<template>
  <component
    :is="styles[niveau].balise"
    :class="styles[niveau].classe"
  >
    <slot />
  </component>
</template>
