<script setup lang="ts">
/** Résultats d'une recherche : des UxLigneArticle, chacun sur sa carte. Plusieurs colonnes dès que la largeur le permet. */
defineProps<{ libelle: string }>()
</script>

<template>
  <section
    :aria-label="libelle"
    class="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-2.5 *:rounded-2xl *:bg-tiroir *:py-1 *:pr-3 *:pl-2"
  >
    <slot />
  </section>
</template>
