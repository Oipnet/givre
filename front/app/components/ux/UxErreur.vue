<script setup lang="ts">
/** Message d'erreur d'un écran ou d'un formulaire, lu tout de suite par un lecteur d'écran. Sans texte, rien ne s'affiche. */
defineProps<{ texte?: string }>()
</script>

<template>
  <p
    v-if="texte"
    role="alert"
    class="font-medium text-depasse"
  >
    {{ texte }}
  </p>
</template>
