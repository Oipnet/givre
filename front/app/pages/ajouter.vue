<script setup lang="ts">
/** Vérifier un produit, puis le ranger. Après un scan, l'adresse porte aussi ce que le code a donné. */
definePageMeta({ middleware: 'household' })

const { query } = useRoute()
</script>

<template>
  <UxEcranRangement
    :nom="String(query.nom ?? '')"
    :quantite="Number(query.quantite) || undefined"
    :code="String(query.code ?? '')"
    :categorie="categories.find(category => category === query.categorie)"
    :poids="Number(query.poids) || undefined"
    @range="navigateTo('/', { replace: true })"
  />
</template>
