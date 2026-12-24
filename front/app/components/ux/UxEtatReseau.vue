<script setup lang="ts">
/**
 * État discret du réseau, comme « Hors ligne, 2 modifications en attente ». Il se place dans un UxEntete.
 * Il y reste même sans texte : les lecteurs d'écran n'annoncent que ce qui change dans une zone déjà présente.
 */
defineProps<{ texte?: string }>()
</script>

<template>
  <div role="status">
    <p
      v-if="texte"
      class="flex items-center gap-2 px-2 pb-2 text-base lg:px-0"
    >
      <UxIcone
        nom="horsLigne"
        :taille="20"
      />
      {{ texte }}
    </p>
  </div>
</template>
