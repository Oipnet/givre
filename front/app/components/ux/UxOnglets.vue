<script setup lang="ts" generic="T extends string | number">
/** Choix d'un congélateur, dans l'en-tête bleu. */
defineProps<{
  libelle: string
  options: readonly { valeur: T, libelle: string }[]
}>()

const choix = defineModel<T>({ required: true })
</script>

<template>
  <div
    role="group"
    :aria-label="libelle"
    class="flex gap-1.5 overflow-x-auto"
  >
    <button
      v-for="option in options"
      :key="option.valeur"
      type="button"
      :aria-pressed="option.valeur === choix"
      class="min-h-14 flex-auto rounded-2xl px-3 font-semibold whitespace-nowrap"
      :class="[option.valeur === choix ? 'bg-fond text-encre' : 'bg-onglet text-entete-encre', UX_APPUI, UX_FOCUS_INTERIEUR]"
      @click="choix = option.valeur"
    >
      {{ option.libelle }}
    </button>
  </div>
</template>
