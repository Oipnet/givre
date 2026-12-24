<script setup lang="ts">
/**
 * Un congélateur ouvert : ses UxTiroir, du haut vers le bas. Dans des UxColonnes.
 * Sur téléphone, un seul est visible à la fois, celui de l'onglet `choisi`, qui donne déjà son nom.
 * Sur grand écran, tous sont côte à côte ; s'il est seul, ses tiroirs occupent la largeur.
 */
defineProps<{
  nom: string
  choisi?: boolean
}>()
</script>

<template>
  <div
    class="min-w-0 flex-col gap-3.5 lg:flex lg:only:grid lg:only:grid-cols-3 lg:only:items-start"
    :class="choisi ? 'flex' : 'hidden'"
  >
    <h2 class="hidden px-2 text-2xl leading-tight font-semibold wrap-break-word lg:col-span-full lg:block">
      {{ nom }}
    </h2>
    <slot />
  </div>
</template>
