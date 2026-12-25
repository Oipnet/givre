<script setup lang="ts">
/** Des idées de repas avec ce qui reste. `idee` ouvre l'une d'elles, pour la cuisiner et sortir ses produits du stock. */
definePageMeta({ middleware: 'household' })

const route = useRoute()
</script>

<template>
  <UxEcranRepas
    :idee="String(route.query.idee ?? '')"
    @choisir="idee => navigateTo({ query: { idee: idee || undefined } }, { replace: !idee })"
    @fini="navigateTo('/', { replace: true })"
  />
</template>
