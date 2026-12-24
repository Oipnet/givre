<script setup lang="ts">
/** Icône décorative : le sens est toujours porté par un texte ou un libellé voisin. */
const { taille = 26 } = defineProps<{
  nom: NomIcone
  taille?: number
}>()
</script>

<template>
  <svg
    aria-hidden="true"
    class="shrink-0"
    :width="taille"
    :height="taille"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2.2"
    stroke-linecap="round"
    stroke-linejoin="round"
  >
    <path :d="ICONES[nom]" />
  </svg>
</template>
