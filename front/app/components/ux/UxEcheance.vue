<script setup lang="ts">
/** Échéance d'un article. La couleur ne suffit pas : `texte` dit toujours l'état en mots. */
export interface Echeance {
  etat: 'bon' | 'bientot' | 'depasse'
  texte: string
}

defineProps<Echeance & {
  /** Plus lisible, pour une fiche. */
  grande?: boolean
}>()

const CLASSES = {
  bon: 'text-discret',
  bientot: 'rounded-md bg-bientot px-2 py-0.5 font-semibold text-bientot-encre',
  depasse: 'rounded-md bg-depasse px-2 py-0.5 font-semibold text-depasse-encre',
} as const
</script>

<template>
  <span
    :class="[CLASSES[etat], grande ? 'text-lg' : 'text-sm']"
  >{{ texte }}</span>
</template>
