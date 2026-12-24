<script setup lang="ts">
import type { Echeance } from './UxEcheance.vue'

/** Ce qu'il reste d'un produit, en grand, puis ses détails. L'échéance n'a de sens que s'il en reste. */
defineProps<{
  quantite: number
  echeance?: Echeance
  details?: readonly { nom: string, valeur: string }[]
}>()
</script>

<template>
  <div class="flex flex-col gap-4.5 px-1 text-encre">
    <div class="flex items-center justify-between gap-3">
      <p>
        <span class="text-7xl leading-none font-bold tracking-tight">{{ quantite }}</span>
        <span class="ml-2 text-lg">en stock</span>
      </p>
      <UxEcheance
        v-if="echeance"
        v-bind="echeance"
        grande
      />
    </div>
    <dl
      v-if="details?.length"
      class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-3.5"
    >
      <template
        v-for="{ nom, valeur } in details"
        :key="nom"
      >
        <dt class="text-discret">
          {{ nom }}
        </dt>
        <dd class="text-right wrap-break-word">
          {{ valeur }}
        </dd>
      </template>
    </dl>
  </div>
</template>
