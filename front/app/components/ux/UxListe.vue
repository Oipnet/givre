<script setup lang="ts">
import type { Echeance } from './UxEcheance.vue'

/** Une liste courte, à lire seulement : des noms, avec un nombre ou une échéance à droite. */
defineProps<{
  lignes: readonly { nom: string, quantite?: number, echeance?: Echeance }[]
  /** Affiché quand la liste est vide. */
  vide?: string
}>()
</script>

<template>
  <ul
    v-if="lignes.length"
    class="text-encre"
  >
    <li
      v-for="(ligne, index) in lignes"
      :key="index"
      class="flex min-h-13 items-center gap-3 text-lg font-medium"
    >
      <span class="min-w-0 flex-1 wrap-break-word">{{ ligne.nom }}</span>
      <span
        v-if="ligne.quantite !== undefined"
        class="shrink-0 text-base font-normal text-discret"
      >{{ ligne.quantite }}</span>
      <UxEcheance
        v-if="ligne.echeance"
        v-bind="ligne.echeance"
        class="shrink-0"
      />
    </li>
  </ul>
  <p
    v-else
    class="text-discret"
  >
    {{ vide }}
  </p>
</template>
