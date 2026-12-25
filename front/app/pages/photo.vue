<script setup lang="ts">
/** Photographier des produits, puis les ranger. `gardee` reprend une photo gardée par l'appareil. */
definePageMeta({ middleware: 'household' })

const { query } = useRoute()
</script>

<template>
  <UxEcranPhoto
    :gardee="String(query.gardee ?? '')"
    @fini="navigateTo('/', { replace: true })"
    @ecrire="navigateTo({ path: '/', query: { q: '' } }, { replace: true })"
  />
</template>
