<script setup lang="ts">
/** Les deux gestes d'une fiche : sortir une unité, ou en remettre une prise par erreur. */
defineProps<{
  /** Plus rien à sortir. */
  epuise?: boolean
}>()

const emit = defineEmits<{ remettre: [], sortir: [] }>()
</script>

<template>
  <div class="grid grid-cols-[5rem_minmax(0,1fr)] gap-3">
    <UxBouton
      variante="secondaire"
      aria-label="Remettre 1"
      @click="emit('remettre')"
    >
      +1
    </UxBouton>
    <UxBouton
      :desactive="epuise"
      @click="emit('sortir')"
    >
      Sortir 1
    </UxBouton>
  </div>
</template>
