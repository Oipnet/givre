<script setup lang="ts">
/** La fiche d'un produit dans son tiroir. L'adresse nomme un de ses lots. */
definePageMeta({ middleware: 'household' })

const id = String(useRoute().params.id)

/** Venu de la recherche, le retour la retrouve telle quelle. */
const from = String(useRouter().options.history.state.back ?? '')
const back = from.startsWith('/?') ? from : '/'
</script>

<template>
  <UxEcranProduit
    :id="id"
    :retour="back"
    @fini="navigateTo(back, { replace: true })"
  />
</template>
