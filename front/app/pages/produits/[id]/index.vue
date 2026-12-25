<script setup lang="ts">
/** La fiche d'un produit dans son tiroir. L'adresse nomme un de ses lots. */
definePageMeta({ middleware: 'household' })

const { params, query } = useRoute()
const id = String(params.id)

/** Venu de la recherche, le retour la retrouve telle quelle. */
const from = String(useRouter().options.history.state.back ?? '')
const back = from.startsWith('/?') ? from : '/'
</script>

<template>
  <UxEcranProduit
    :id="id"
    :etiquette="query.etiquette !== undefined"
    :retour="back"
    @fini="navigateTo(back, { replace: true })"
  />
</template>
