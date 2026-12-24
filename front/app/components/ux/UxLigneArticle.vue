<script setup lang="ts">
import type { Echeance } from './UxEcheance.vue'

/**
 * Un article en stock. Avec `@ouvrir`, toucher la ligne l'ouvre ; avec `@sortir`, « −1 » en sort une unité, sauf à zéro.
 * Sans eux, la ligne ne fait que montrer l'article.
 */
defineProps<{
  nom: string
  quantite: number
  echeance: Echeance
  /** Congélateur et tiroir, quand la ligne est affichée hors de son tiroir. */
  lieu?: string
  /** L'article est affiché dans le volet. */
  ouverte?: boolean
  onOuvrir?: () => void
  onSortir?: () => void
}>()
</script>

<template>
  <div
    class="flex min-h-18 items-center gap-3 text-encre"
    :class="ouverte && 'rounded-xl bg-poignee!'"
  >
    <component
      :is="onOuvrir ? 'button' : 'div'"
      :type="onOuvrir && 'button'"
      :aria-current="ouverte || undefined"
      class="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
      :class="onOuvrir && [UX_APPUI, UX_FOCUS]"
      @click="onOuvrir?.()"
    >
      <span class="min-w-9 shrink-0 text-center text-3xl leading-none font-semibold">{{ quantite }}</span>
      <span class="flex min-w-0 flex-col items-start gap-1">
        <span class="max-w-full text-lg leading-tight font-semibold wrap-break-word">{{ nom }}</span>
        <span class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-discret">
          <UxEcheance v-bind="echeance" />
          <span v-if="lieu">{{ lieu }}</span>
        </span>
      </span>
    </component>
    <button
      v-if="onSortir"
      type="button"
      :disabled="quantite === 0"
      :aria-label="`Sortir 1 ${nom}`"
      class="h-14 w-15 shrink-0 rounded-2xl bg-touche text-xl font-semibold text-touche-encre"
      :class="[UX_APPUI, UX_FOCUS]"
      @click="onSortir()"
    >
      −1
    </button>
  </div>
</template>
