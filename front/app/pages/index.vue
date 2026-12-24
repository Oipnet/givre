<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { categoryNames } from '~/lib/categories'
import type { Filter } from '~/lib/search'
import type { StockLine } from '~/lib/stock'
import type { Suggestion } from '~/lib/suggestions'
import { askStock, availableFilters, filterNames, isFilter } from '~/lib/search'
import { deadline, stockByCompartment } from '~/lib/stock'
import { placeName, readQuantity, suggestProducts, writtenProduct } from '~/lib/suggestions'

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
const { ready: updateReady, apply: applyUpdate, dismiss: dismissUpdate } = useAppUpdate()

/** Les sorties en cours d'envoi partent avant le rechargement. */
async function update() {
  await loadItems().catch(() => {})
  await applyUpdate()
}

// Tant que les articles ne sont pas chargés, aucun tiroir ne s'affiche : il paraîtrait vide.
const rooms = computed(() => {
  if (!items.value) return []
  // Une ligne qui vient de tomber à zéro reste à sa place : un deuxième appui rapide toucherait la suivante.
  const stock = stockByCompartment(items.value, message.value?.line)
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
// « 6 steaks » cherche les steaks, et en propose six à ranger.
const asked = computed(() => readQuantity(query.value))
const filter = ref<Filter>(isFilter(route.query.filtre) ? route.query.filtre : 'all')
watch(searching, (open) => {
  if (open) return
  query.value = ''
  filter.value = 'all'
})

// Pendant qu'une page se prépare, Nuxt ignore tout autre navigateTo. Taper puis valider aussitôt perdrait la touche Entrée :
// quitter la recherche attend donc la fin de son ouverture.
let opening: Promise<unknown> | undefined
function search() {
  if (searching.value || opening) return
  opening = Promise.resolve(navigateTo({ query: { q: '' } })).finally(() => {
    opening = undefined
  })
}
const closeSearch = () => navigateTo('/', { replace: true })

/** Sur grand écran, le stock reste affiché tant que rien n'est écrit. */
function searchFromHeader() {
  if (query.value.trim()) search()
  else if (searching.value) closeSearch()
}

// Tant que les articles ne sont pas chargés, pas de réponse : « il n'y en a plus » serait faux.
const result = computed(() => items.value && askStock(items.value, asked.value.name, filter.value, message.value?.line))
const writing = computed(() => asked.value.name !== '')
const hasStock = computed(() => !!message.value?.line || (items.value?.some(({ quantity }) => quantity > 0) ?? false))
const answer = computed(() => result.value && (writing.value || hasStock.value)
  ? result.value.answer
  : { titre: 'Ajouter', sousTitre: 'Écrivez un nom, ou « 6 steaks » pour en ranger plusieurs.' })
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

/** Le retour retrouve la recherche telle quelle. */
async function leaveFor(page: RouteLocationRaw) {
  await opening
  if (searching.value) await navigateTo({ query: { q: query.value, filtre: filter.value === 'all' ? undefined : filter.value } }, { replace: true })
  await navigateTo(page)
}

const choose = (nom: string) => leaveFor({ path: '/ajouter', query: { nom, quantite: asked.value.quantity } })

/** Une ligne à zéro, gardée le temps d'annuler, ne s'ouvre pas. */
const open = ({ lots: [lot] }: StockLine) => lot && leaveFor(`/produits/${lot.id}`)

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
              @valider="writing && choose(asked.name)"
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
          @ouvrir="open(item)"
          @sortir="takeOut(item)"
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
                @ouvrir="open(item)"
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
      <!-- Seulement ici : cet écran n'a pas de saisie que le rechargement ferait perdre. -->
      <UxAvis
        v-if="updateReady && !message && !searching"
        texte="Une nouvelle version de Givre est prête."
        action="Mettre à jour"
        @agir="update"
        @fermer="dismissUpdate"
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
