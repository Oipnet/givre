<script setup lang="ts">
/** Espace des composants : l'un sous l'autre, côte à côte, ou en deux colonnes égales. */
const { sens = 'colonne', espace = 'normal' } = defineProps<{
  sens?: 'colonne' | 'ligne' | 'grille'
  espace?: 'serre' | 'normal' | 'large'
  /** Ne reçoit aucun appui, sans changer d'aspect : le temps qu'un double appui passe. */
  gelee?: boolean
}>()

const CLASSES_SENS = {
  colonne: 'flex flex-col',
  ligne: 'flex flex-wrap items-center',
  grille: 'grid grid-cols-2',
} as const

const CLASSES_ESPACE = {
  serre: 'gap-1.5',
  normal: 'gap-3.5',
  large: 'gap-6',
} as const
</script>

<template>
  <div :class="[CLASSES_SENS[sens], CLASSES_ESPACE[espace], gelee && 'pointer-events-none']">
    <slot />
  </div>
</template>
