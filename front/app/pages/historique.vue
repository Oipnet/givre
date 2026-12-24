<script setup lang="ts">
import { historyByDay } from '~/lib/history'
import { lineOf } from '~/lib/stock'

/** Qui a ajouté ou sorti quoi. Avec `?produit=`, l'identifiant d'un lot, l'historique s'ouvre sur ce produit. */
definePageMeta({ middleware: 'household' })

const product = String(useRoute().query.produit ?? '')
const back = product ? useSheetAddress(product) : '/'
const scope = ref<'product' | 'household'>(product ? 'product' : 'household')
const oneProduct = computed(() => scope.value === 'product')

const { household } = useHousehold()
const { freezers, load: loadFreezers } = useFreezers()
const { items, load: loadItems } = useItems()
const { movements, hasMore, load, loadMore } = useHistory(() => oneProduct.value ? product : undefined)

const loading = useSubmission(async () => {
  // Les articles d'abord : ils disent quels lots composent le produit.
  await Promise.all([loadFreezers(), loadItems()])
  await load()
})
const changing = useSubmission((action: () => Promise<void>) => action())
onMounted(() => household.value && loading.submit())
watch(scope, () => {
  movements.value = undefined
  // Un chargement en cours voit lui-même le changement.
  if (!loading.pending.value) changing.submit(load)
})

const freezerOf = ({ compartmentId }: Item) => freezers.value?.find(({ compartments }) => compartments.some(({ id }) => id === compartmentId))?.name
const days = computed(() => historyByDay(movements.value ?? [], { items: items.value ?? [], placeOf: freezerOf, oneProduct: oneProduct.value }))
const productName = computed(() => product && items.value ? lineOf(items.value, product)?.name : undefined)
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="Qui a pris quoi"
        :sous-titre="productName"
        :retour="back"
      >
        <UxOnglets
          v-if="product"
          v-model="scope"
          libelle="Historique"
          :options="[{ valeur: 'product', libelle: 'Ce produit' }, { valeur: 'household', libelle: 'Tout le foyer' }]"
        />
      </UxEntete>
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message || changing.errors.value.message" />
    <UxTexte v-if="movements?.length === 0">
      Rien pour le moment.
    </UxTexte>
    <UxHistorique :jours="days" />
    <UxBouton
      v-if="hasMore"
      variante="secondaire"
      :desactive="changing.pending.value"
      @click="changing.submit(loadMore)"
    >
      Voir plus
    </UxBouton>
  </UxEcran>
</template>
