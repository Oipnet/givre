<script setup lang="ts">
const { message } = useHealth()
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete titre="Givre" />
    </template>
    <UxTexte>L’inventaire de nos congélateurs.</UxTexte>
    <UxTexte niveau="discret">
      {{ message }}
    </UxTexte>
  </UxEcran>
</template>
