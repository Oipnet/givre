<script setup lang="ts">
const { message } = useHealth()
</script>

<template>
  <UxEcran>
    <UxTexte niveau="titre">
      Givre
    </UxTexte>
    <UxTexte>L’inventaire de nos congélateurs.</UxTexte>
    <UxTexte niveau="discret">
      {{ message }}
    </UxTexte>
  </UxEcran>
</template>
