<script setup lang="ts">
/** Le produit dont on demande s'il est toujours là, en grand : le téléphone se lit devant la porte ouverte. */
defineProps<{
  nom: string
  quantite: number
  lieu?: string
  /** Pourquoi ce produit : son échéance, ou depuis quand personne n'y a touché. */
  raison?: string
}>()
</script>

<template>
  <!-- Un lecteur d'écran annonce le produit suivant après chaque réponse. -->
  <section
    aria-live="polite"
    aria-atomic="true"
    class="px-1 text-encre"
  >
    <h2 class="text-4xl leading-tight font-bold tracking-tight wrap-break-word">
      {{ nom }}
    </h2>
    <p class="mt-3 text-2xl font-medium">
      {{ quantite }} en stock
    </p>
    <p class="mt-3 text-base leading-normal text-discret">
      {{ lieu }}<br>{{ raison }}
    </p>
  </section>
</template>
