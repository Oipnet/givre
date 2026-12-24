<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import type { Filter } from '~/lib/search'
import type { Suggestion } from '~/lib/suggestions'
import { askStock, availableFilters, filterNames, isFilter } from '~/lib/search'
import { deadline, stockByCompartment } from '~/lib/stock'
import { placeName, readQuantity, suggestProducts, writtenProduct } from '~/lib/suggestions'

/**
 * Le congélateur choisi, comme si on ouvrait la porte : ses tiroirs et ce qu'ils contiennent.
 * La recherche (`/?q=…`) n'est pas une autre page :
 * le champ du bas reste en place, sinon le clavier de l'iPhone se fermerait à l'ouverture.
 */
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

const { message, undo } = useUndo()
const { takeOut } = useExit()

// Tant que les articles ne sont pas chargés, aucun tiroir ne s'affiche : il paraîtrait vide.
const drawers = computed(() => {
  if (!items.value) return []
  // Une ligne qui vient de tomber à zéro reste à sa place : un deuxième appui rapide toucherait la suivante.
  const stock = stockByCompartment(items.value, message.value?.line)
  return freezer.value?.compartments.map(({ id, name }) => ({ id, name, items: stock.get(id) })) ?? []
})

const leaving = useSubmission(logout)

const route = useRoute()
const searching = computed(() => route.query.q !== undefined)
const query = ref(String(route.query.q ?? ''))
// « 6 steaks » cherche les steaks, et en propose six à ranger.
const asked = computed(() => readQuantity(query.value))
const filter = ref<Filter>(isFilter(route.query.filtre) ? route.query.filtre : 'all')
watch(searching, (open) => {
  if (open) return
  query.value = ''
  filter.value = 'all'
})

const search = () => searching.value || navigateTo({ query: { q: '' } })
const closeSearch = () => navigateTo('/', { replace: true })

// Tant que les articles ne sont pas chargés, pas de réponse : « il n'y en a plus » serait faux.
const result = computed(() => items.value && askStock(items.value, asked.value.name, filter.value))
const writing = computed(() => asked.value.name !== '')
const hasStock = computed(() => items.value?.some(({ quantity }) => quantity > 0) ?? false)
const filters = computed(() => availableFilters(items.value ?? [], filter.value)
  .map(valeur => ({ valeur, libelle: filterNames[valeur] })))

const suggestions = computed(() => {
  // Un filtre seul sert à regarder le stock, pas à ajouter.
  if (!writing.value && filter.value !== 'all') return []
  const stock = { items: items.value ?? [], freezers: freezers.value ?? [] }
  const known = suggestProducts(asked.value.name, stock)
  const written = writtenProduct(asked.value.name, known, stock)
  return written ? [...known, written] : known
})

function describe({ category, compartmentId, quantity }: Suggestion) {
  const guess = [categoryNames[category], placeName(freezers.value ?? [], compartmentId)].filter(Boolean).join(', ')
  return quantity ? `${guess}. Il en reste ${quantity}.` : guess
}

const propositions = computed(() => suggestions.value.map(suggestion => ({ nom: suggestion.name, detail: describe(suggestion) })))

async function choose(nom: string) {
  // Le bouton « retour » du téléphone retrouve la recherche telle quelle.
  await navigateTo({ query: { q: query.value, filtre: filter.value === 'all' ? undefined : filter.value } }, { replace: true })
  await navigateTo({ path: '/ajouter', query: { nom, quantite: asked.value.quantity } })
}

// Le message couvrirait les propositions les plus proches du pouce.
watch(searching, (open) => {
  if (open) message.value = null
})
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEnteteRecherche
        v-if="searching"
        v-bind="result && (writing || hasStock) ? result.answer : { titre: 'Ajouter', sousTitre: 'Écrivez un nom, ou « 6 steaks » pour en ranger plusieurs.' }"
        @fermer="closeSearch"
      />
      <UxEntete
        v-else
        titre="Givre"
      >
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
    <template v-if="searching">
      <UxFiltres
        v-if="hasStock"
        v-model="filter"
        libelle="Filtres"
        :options="filters"
      />
      <!-- Sans texte, les derniers produits passent devant le stock : les reprendre reste l'affaire de deux gestes. -->
      <template v-if="!writing && propositions.length">
        <UxTexte niveau="section">
          Ajouter
        </UxTexte>
        <UxTexte niveau="discret">
          Pour plusieurs, écrivez le nombre devant : « 6 steaks ».
        </UxTexte>
        <UxPropositions
          libelle="Produits à ajouter"
          :propositions="propositions"
          :quantite="asked.quantity"
          @choisir="choose"
        />
        <UxTexte
          v-if="hasStock"
          niveau="section"
        >
          En stock
        </UxTexte>
      </template>
      <UxResultats
        v-if="result?.found.length"
        libelle="En stock"
      >
        <UxLigneArticle
          v-for="item in result.found"
          :key="item.id"
          :nom="item.name"
          :quantite="item.quantity"
          :echeance="deadline(item.bestBefore)"
          :lieu="placeName(freezers ?? [], item.compartmentId)"
        />
      </UxResultats>
      <UxPropositions
        v-if="writing"
        libelle="Produits à ajouter"
        :propositions="propositions"
        :quantite="asked.quantity"
        @choisir="choose"
      />
    </template>
    <template v-else>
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
            @sortir="takeOut(item)"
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
    </template>

    <template #message>
      <UxAnnulation
        v-model="message"
        @annuler="undo"
      />
    </template>
    <template
      v-if="freezers?.length"
      #pied
    >
      <UxBarreAction
        v-model="query"
        @ecrire="search"
        @valider="writing && choose(asked.name)"
      />
    </template>
  </UxEcran>
</template>
