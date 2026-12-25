<script setup lang="ts">
import type { Echeance } from './UxEcheance.vue'

/** Un produit et le nombre à en prendre, de zéro à `max`. Se place dans un UxCarte. */
defineProps<{
  nom: string
  /** Où le prendre, par exemple. */
  detail?: string
  echeance?: Echeance
  max: number
}>()

const quantite = defineModel<number>({ required: true })
</script>

<template>
  <div class="flex flex-wrap items-center justify-end gap-2 text-encre">
    <!-- Sur un petit téléphone, les boutons passent dessous plutôt que de couper le nom. -->
    <div class="flex min-w-28 flex-1 flex-col items-start gap-1">
      <p class="max-w-full text-lg leading-tight font-semibold wrap-break-word">
        {{ nom }}
      </p>
      <p
        v-if="detail"
        class="text-discret"
      >
        {{ detail }}
      </p>
      <UxEcheance
        v-if="echeance"
        v-bind="echeance"
      />
    </div>
    <UxQuantite
      v-model="quantite"
      :libelle="nom"
      :min="0"
      :max="max"
    />
  </div>
</template>
