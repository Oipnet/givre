<script setup lang="ts">
import type { Echeance } from './UxEcheance.vue'

/** Une idée de repas à ouvrir. `principale` met en avant celle qui finit le produit le plus urgent. */
defineProps<{
  nom: string
  minutes: number
  /** Les produits à finir que ce repas utilise. */
  echeances?: readonly Echeance[]
  principale?: boolean
}>()

const emit = defineEmits<{ ouvrir: [] }>()
</script>

<template>
  <button
    type="button"
    class="flex w-full items-start gap-2.5 rounded-[1.25rem] py-4 pr-3.5 pl-4.5 text-left"
    :class="[principale ? 'bg-action text-action-encre' : 'bg-tiroir text-encre', UX_APPUI, UX_FOCUS]"
    @click="emit('ouvrir')"
  >
    <span class="flex min-w-0 flex-1 flex-col gap-3">
      <span
        class="leading-tight font-semibold tracking-tight wrap-break-word"
        :class="principale ? 'text-2xl' : 'text-xl'"
      >{{ nom }}</span>
      <span class="flex flex-wrap items-center gap-2">
        <span>{{ minutes }} min</span>
        <UxEcheance
          v-for="echeance in echeances"
          :key="echeance.texte"
          v-bind="echeance"
        />
      </span>
    </span>
    <UxIcone
      nom="suivant"
      class="shrink-0"
    />
  </button>
</template>
