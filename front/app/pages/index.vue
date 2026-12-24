<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import type { Filter } from '~/lib/search'
import type { Suggestion } from '~/lib/suggestions'
import { askStock, availableFilters, filterNames, isFilter } from '~/lib/search'
import { deadline, stockByCompartment } from '~/lib/stock'
import { placeName, suggestProducts, writtenProduct } from '~/lib/suggestions'

/**
 * Les congélateurs, comme si on ouvrait la porte : leurs tiroirs et ce qu'ils contiennent.
 * Sur téléphone, celui de l'onglet choisi ; sur grand écran, tous côte à côte.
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
const rooms = computed(() => {
  if (!items.value) return []
  // Un article qui vient de tomber à zéro garde sa ligne : un deuxième appui rapide toucherait l'article suivant.
  const stock = stockByCompartment(items.value, message.value?.itemId)
  return (freezers.value ?? []).map(({ id, name, compartments }) => ({
    id,
    name,
    drawers: compartments.map(({ id, name }) => ({ id, name, items: stock.get(id) })),
  }))
})

const leaving = useSubmission(logout)

const route = useRoute()
const searching = computed(() => route.query.q !== undefined)
const query = ref(String(route.query.q ?? ''))
const filter = ref<Filter>(isFilter(route.query.filtre) ? route.query.filtre : 'all')
watch(searching, (open) => {
  if (open) return
  query.value = ''
  filter.value = 'all'
})

const search = () => searching.value || navigateTo({ query: { q: '' } })
const closeSearch = () => navigateTo('/', { replace: true })

/** Sur grand écran, le stock reste affiché tant que rien n'est écrit. */
function searchFromHeader() {
  if (query.value.trim()) search()
  else if (searching.value) closeSearch()
}

// Tant que les articles ne sont pas chargés, pas de réponse : « il n'y en a plus » serait faux.
const result = computed(() => items.value && askStock(items.value, query.value, filter.value, message.value?.itemId))
const writing = computed(() => query.value.trim() !== '')
const hasStock = computed(() => items.value?.some(({ id, quantity }) => quantity > 0 || id === message.value?.itemId) ?? false)
const answer = computed(() => result.value && (writing.value || hasStock.value)
  ? result.value.answer
  : { titre: 'Ajouter', sousTitre: 'Écrivez un nom, ou reprenez un produit.' })
const filters = computed(() => availableFilters(items.value ?? [], filter.value)
  .map(valeur => ({ valeur, libelle: filterNames[valeur] })))

const suggestions = computed(() => {
  // Un filtre seul sert à regarder le stock, pas à ajouter.
  if (!writing.value && filter.value !== 'all') return []
  const stock = { items: items.value ?? [], freezers: freezers.value ?? [] }
  const known = suggestProducts(query.value, stock)
  const written = writtenProduct(query.value, known, stock)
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
  await navigateTo({ path: '/ajouter', query: { nom } })
}

// Le message couvrirait les propositions les plus proches du pouce.
watch(searching, (open) => {
  if (open) message.value = null
})
</script>

<template>
  <UxEcran
    disposition="large"
    pied-telephone
  >
    <template #entete>
      <UxSelonEcran
        v-if="searching"
        sur="telephone"
      >
        <UxEnteteRecherche
          v-bind="answer"
          @fermer="closeSearch"
        />
      </UxSelonEcran>
      <!-- Toujours là sur grand écran : le champ garde le curseur quand la recherche s'ouvre. -->
      <UxSelonEcran :sur="searching ? 'ordinateur' : 'partout'">
        <UxEntete titre="Givre">
          <template #actions>
            <UxBoutonIcone
              icone="foyer"
              libelle="Notre foyer"
              variante="entete"
              vers="/foyer"
              etendu
            />
          </template>
          <template
            v-if="freezers?.length"
            #recherche
          >
            <UxBarreAction
              v-model="query"
              entete
              @ecrire="searchFromHeader"
              @valider="query.trim() && choose(query)"
            />
          </template>
          <UxSelonEcran sur="telephone">
            <UxOnglets
              v-if="freezers?.length"
              v-model="tab"
              libelle="Congélateurs"
              :options="freezers.map(({ id, name }) => ({ valeur: id, libelle: name }))"
            />
          </UxSelonEcran>
        </UxEntete>
      </UxSelonEcran>
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <template v-if="searching">
      <!-- Sur téléphone, la réponse est dans l'en-tête. -->
      <UxSelonEcran sur="ordinateur">
        <UxTexte niveau="section">
          {{ answer.titre }}
        </UxTexte>
        <UxTexte niveau="discret">
          {{ answer.sousTitre }}
        </UxTexte>
      </UxSelonEcran>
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
        <UxPropositions
          libelle="Produits à ajouter"
          :propositions="propositions"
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
          @sortir="takeOut(item)"
        />
      </UxResultats>
      <UxPropositions
        v-if="writing"
        libelle="Produits à ajouter"
        :propositions="propositions"
        @choisir="choose"
      />
    </template>
    <template v-else>
      <UxColonnes v-if="rooms.length">
        <UxCongelateur
          v-for="room in rooms"
          :key="room.id"
          :nom="room.name"
          :choisi="room.id === tab"
        >
          <UxTiroir
            v-for="drawer in room.drawers"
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
        </UxCongelateur>
      </UxColonnes>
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
        @valider="query.trim() && choose(query)"
      />
    </template>
  </UxEcran>
</template>
