<script setup lang="ts">
import type { LabelLayout } from '~/lib/labels'

/** L'aperçu d'une étiquette, tel qu'il sera imprimé : noir sur blanc, même avec le thème sombre. */
const { etiquette } = defineProps<{
  etiquette: LabelLayout
  /** Ce que montre l'aperçu, pour un lecteur d'écran. */
  description: string
}>()

const canvas = useTemplateRef('canvas')
/** Assez de points pour rester net sur tout écran, à la largeur d'affichage la plus grande. */
const LARGEUR = 1200

watchEffect(() => {
  if (canvas.value) drawLabel(canvas.value, etiquette, LARGEUR / Math.max(etiquette.width, etiquette.height))
}, { flush: 'post' })
</script>

<template>
  <div class="flex justify-center rounded-[1.25rem] bg-tiroir px-4 py-6">
    <canvas
      ref="canvas"
      role="img"
      :aria-label="description"
      class="max-h-72 max-w-full rounded-lg"
    />
  </div>
</template>
