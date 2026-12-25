<script setup lang="ts">
import type { Box } from '~/lib/label-formats'
import { A4 } from '~/lib/label-formats'

/**
 * Une planche d'étiquettes A4, vue de haut. Avec un modèle, on touche la première case libre (comptée depuis 0),
 * et les `nombre` suivantes se remplissent.
 */
const { cases, nombre = 0 } = defineProps<{
  /** Les étiquettes, en millimètres. */
  cases: readonly Box[]
  nombre?: number
}>()

const premiere = defineModel<number>()

const part = (longueur: number, total: number) => `${longueur / total * 100}%`
const place = ({ x, y, width, height }: Box) => ({
  left: part(x, A4.width),
  top: part(y, A4.height),
  width: part(width, A4.width),
  height: part(height, A4.height),
})

const choisissable = computed(() => premiere.value !== undefined)
const remplie = (index: number) => premiere.value !== undefined && index >= premiere.value && index < premiere.value + nombre
</script>

<template>
  <div
    :role="choisissable ? 'group' : 'img'"
    :aria-label="choisissable ? 'Première case libre' : 'Aperçu de la planche'"
    class="relative aspect-[210/297] w-full overflow-hidden rounded-md bg-white shadow-[0_0_0_1px_var(--color-trait)]"
  >
    <component
      :is="choisissable ? 'button' : 'span'"
      v-for="(boite, index) in cases"
      :key="index"
      :type="choisissable ? 'button' : undefined"
      :aria-label="choisissable ? `Case ${index + 1}` : undefined"
      :aria-pressed="choisissable ? index === premiere : undefined"
      class="absolute rounded-xs border"
      :class="[remplie(index) ? 'border-action bg-action' : 'border-discret', choisissable && ['cursor-pointer touch-manipulation', UX_FOCUS]]"
      :style="place(boite)"
      @click="choisissable && (premiere = index)"
    />
  </div>
</template>
