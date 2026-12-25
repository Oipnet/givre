<script setup lang="ts">
/** Dicter ou écrire une phrase, puis ranger et sortir ce qu'elle nomme. `phrase` reprend une phrase gardée par l'appareil. */
definePageMeta({ middleware: 'household' })

const { query } = useRoute()
</script>

<template>
  <UxEcranDictee
    :phrase="String(query.phrase ?? '')"
    @fini="navigateTo('/', { replace: true })"
  />
</template>
