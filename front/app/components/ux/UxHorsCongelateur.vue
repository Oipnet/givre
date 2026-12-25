<script setup lang="ts">
/** Les produits qui vont au frigo ou au placard, que la personne peut quand même congeler. Vide, elle ne montre rien. */
defineProps<{ noms: readonly string[] }>()

/** Le rang du produit dans `noms`. */
const emit = defineEmits<{ congeler: [index: number] }>()
</script>

<template>
  <section
    v-if="noms.length"
    class="flex flex-col gap-1 pl-3.5"
  >
    <h2 class="font-semibold text-discret">
      Pas au congélateur
    </h2>
    <div
      v-for="(nom, index) in noms"
      :key="index"
      class="flex min-h-16 flex-wrap items-center justify-end gap-2"
    >
      <span class="min-w-28 flex-1 text-lg font-semibold wrap-break-word">{{ nom }}</span>
      <button
        type="button"
        :aria-label="`Congeler aussi ${nom}`"
        class="min-h-14 rounded-2xl bg-tiroir px-4 font-semibold text-touche-encre"
        :class="[UX_APPUI, UX_FOCUS]"
        @click="emit('congeler', index)"
      >
        Congeler aussi
      </button>
    </div>
  </section>
</template>
