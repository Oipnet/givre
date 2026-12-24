<script setup lang="ts">
/** Vérifier un produit, puis le ranger. */
definePageMeta({ middleware: 'household' })

const { query } = useRoute()
</script>

<template>
  <UxEcranRangement
    :nom="String(query.nom ?? '')"
    :quantite="Number(query.quantite) || undefined"
    @range="navigateTo('/', { replace: true })"
  />
</template>
