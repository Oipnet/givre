<script setup lang="ts">
import { deadline, stockByCompartment } from '~/lib/stock'

/** Le congélateur choisi, comme si on ouvrait la porte : ses tiroirs et ce qu'ils contiennent. */
definePageMeta({ middleware: 'household' })

const { logout } = useAccount()
const { household } = useHousehold()
const { freezers, load: loadFreezers } = useFreezers()
const { items, load: loadItems } = useItems()

const loading = useSubmission(() => Promise.all([loadFreezers(), loadItems()]))
onMounted(() => household.value && loading.submit())

const chosen = useState('chosen-freezer', () => '')
const freezer = computed(() => freezers.value?.find(({ id }) => id === chosen.value) ?? freezers.value?.[0])
const tab = computed({
  get: () => freezer.value?.id ?? '',
  set: (id) => {
    chosen.value = id
  },
})

// Tant que les articles ne sont pas chargés, aucun tiroir ne s'affiche : il paraîtrait vide.
const drawers = computed(() => {
  if (!items.value) return []
  const stock = stockByCompartment(items.value)
  return freezer.value?.compartments.map(({ id, name }) => ({ id, name, items: stock.get(id) })) ?? []
})

const leaving = useSubmission(logout)
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete titre="Givre">
        <template #actions>
          <UxBoutonIcone
            icone="foyer"
            libelle="Notre foyer"
            variante="entete"
            vers="/foyer"
          />
        </template>
        <UxOnglets
          v-if="freezers?.length"
          v-model="tab"
          libelle="Congélateurs"
          :options="freezers.map(({ id, name }) => ({ valeur: id, libelle: name }))"
        />
      </UxEntete>
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <UxTiroir
      v-for="drawer in drawers"
      :key="drawer.id"
      :nom="drawer.name"
      vide="C’est vide."
    >
      <template
        v-if="drawer.items"
        #default
      >
        <UxLigneArticle
          v-for="item in drawer.items"
          :key="item.id"
          :nom="item.name"
          :quantite="item.quantity"
          :echeance="deadline(item.bestBefore)"
        />
      </template>
    </UxTiroir>
    <template v-if="freezers?.length === 0">
      <UxTexte>Votre foyer n’a pas de congélateur.</UxTexte>
      <UxBouton vers="/congelateurs">
        En ajouter un
      </UxBouton>
    </template>
    <UxErreur :texte="leaving.errors.value.message" />
    <UxBouton
      variante="discret"
      :desactive="leaving.pending.value"
      @click="leaving.submit()"
    >
      Se déconnecter
    </UxBouton>
  </UxEcran>
</template>
