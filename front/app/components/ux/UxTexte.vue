<script setup lang="ts">
const { niveau = 'corps' } = defineProps<{
  niveau?: 'titre' | 'section' | 'corps' | 'discret'
  centre?: boolean
}>()

const styles = {
  titre: { balise: 'h1', classe: 'text-3xl leading-tight font-bold tracking-tight' },
  section: { balise: 'h2', classe: 'text-xl font-semibold' },
  corps: { balise: 'p', classe: 'text-lg' },
  discret: { balise: 'p', classe: 'text-base text-discret' },
} as const
</script>

<template>
  <component
    :is="styles[niveau].balise"
    :class="[styles[niveau].classe, centre && 'text-center']"
  >
    <slot />
  </component>
</template>
