<script setup lang="ts" generic="T extends string | number">
/** Choix d'une catégorie, dans une rangée qui défile jusqu'aux bords de l'écran. */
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
    class="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4"
  >
    <button
      v-for="option in options"
      :key="option.valeur"
      type="button"
      :aria-pressed="option.valeur === choix"
      class="min-h-12 shrink-0 rounded-xl px-4 font-medium"
      :class="[option.valeur === choix ? 'bg-encre text-fond' : 'bg-tiroir text-encre', UX_APPUI, UX_FOCUS_INTERIEUR]"
      @click="choix = option.valeur"
    >
      {{ option.libelle }}
    </button>
  </div>
</template>
