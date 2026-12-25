<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { categoryNames } from '~/lib/categories'
import { describeConnection, describeUnsent } from '~/lib/local'
import type { Filter } from '~/lib/search'
import type { StockLine } from '~/lib/stock'
import type { Suggestion } from '~/lib/suggestions'
import { usedLines } from '~/lib/meals'
import { askStock, availableFilters, filterNames, isFilter } from '~/lib/search'
import { deadline, lineOf, stockByCompartment } from '~/lib/stock'
import { placeName, readQuantity, suggestProducts, writtenProduct } from '~/lib/suggestions'

/**
 * Les congélateurs, comme si on ouvrait la porte : leurs tiroirs et ce qu'ils contiennent.
 * Sur téléphone, celui de l'onglet choisi ; sur grand écran, tous côte à côte.
 * Sur grand écran, la fiche (`/?produit=…`), le rangement (`/?nom=…`), la dictée (`/?dictee`), l'ajout par photo
 * (`/?photo`), les idées de repas (`/?repas`) et la liste de courses (`/?courses`) s'ouvrent dans un volet, à côté du stock.
 * La recherche (`/?q=…`) n'est pas une autre page :
 * le champ du bas reste en place, sinon le clavier de l'iPhone se fermerait à l'ouverture.
 */
definePageMeta({ middleware: 'household' })

const { logout } = useAccount()
const { household } = useHousehold()
const { freezers } = useFreezers()
const { items, load } = useItems()
const { connection, waiting, sync } = useSync()
const { data, store } = useLocal()
const { sentences, forget } = useDictation()
const { photos, forget: forgetPhoto } = usePhotos()

const loading = useSubmission(load)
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
const { buy } = useShopping()
const { ready: updateReady, apply: applyUpdate, dismiss: dismissUpdate } = useAppUpdate()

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

/** Se déconnecter efface les données de l'appareil : s'il reste des modifications, des phrases ou des photos, la personne doit le savoir. */
const unsent = computed(() => describeUnsent(waiting.value, sentences.value.length, photos.value.length))
const leaveAnyway = ref(false)
const leaving = useSubmission(async () => {
  if (unsent.value && !leaveAnyway.value) {
    await sync().catch(() => {})
    leaveAnyway.value = unsent.value !== ''
    if (leaveAnyway.value) return
  }
  await logout()
})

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

const searchState = () => searching.value
  ? { q: query.value, filtre: filter.value === 'all' ? undefined : filter.value }
  : {}

const wide = useWideScreen()
/**
 * Ce que montre le volet : la fiche d'un produit, un produit à ranger, la dictée d'une phrase ou une photo, nouvelle (vide) ou gardée,
 * les idées de repas, toutes (vide) ou une seule, ou la liste de courses (`ranger` pour ranger le panier).
 */
const sheet = computed(() => ({
  product: String(route.query.produit ?? ''),
  name: String(route.query.nom ?? ''),
  quantity: Number(route.query.quantite) || undefined,
  sentence: route.query.dictee === undefined ? undefined : String(route.query.dictee ?? ''),
  photo: route.query.photo === undefined ? undefined : String(route.query.photo ?? ''),
  meal: route.query.repas === undefined ? undefined : String(route.query.repas ?? ''),
  shopping: route.query.courses === undefined ? undefined : String(route.query.courses ?? ''),
}))
const sheetOpen = computed(() => sheet.value.product !== '' || sheet.value.name !== '' || sheet.value.sentence !== undefined || sheet.value.photo !== undefined || sheet.value.meal !== undefined || sheet.value.shopping !== undefined)
const sheetKind = computed(() => {
  const { product, name, quantity, sentence, photo, meal } = sheet.value
  if (product) return { key: product, label: 'Fiche du produit' }
  if (name) return { key: `${quantity ?? 1} ${name}`, label: 'Produit à ranger' }
  if (sentence !== undefined) return { key: `dictee-${sentence}`, label: 'Dictée' }
  if (photo !== undefined) return { key: `photo-${photo}`, label: 'Ajout par photo' }
  return meal === undefined ? { key: 'courses', label: 'Liste de courses' } : { key: 'repas', label: 'Idées de repas' }
})
const closeSheet = () => navigateTo({ query: searchState() }, { replace: true })

function pageOf({ product, name, quantity, sentence, photo, meal, shopping }: typeof sheet.value): RouteLocationRaw {
  if (product) return `/produits/${product}`
  if (sentence !== undefined) return { path: '/dicter', query: { phrase: sentence || undefined } }
  if (photo !== undefined) return { path: '/photo', query: { gardee: photo || undefined } }
  if (meal !== undefined) return { path: '/repas', query: { idee: meal || undefined } }
  if (shopping !== undefined) return { path: '/courses', query: shopping ? { ranger: null } : {} }
  return { path: '/ajouter', query: { nom: name, quantite: quantity } }
}

async function show(next: Partial<typeof sheet.value>) {
  await opening
  const { product = '', name = '', quantity, sentence, photo, meal, shopping } = next
  if (wide.value) {
    // Passer d'un produit à l'autre n'allonge pas l'historique : le retour ferme le volet.
    const query = { ...searchState(), produit: product || undefined, nom: name || undefined, quantite: quantity, dictee: sentence, photo, repas: meal, courses: shopping }
    return navigateTo({ query }, { replace: sheetOpen.value })
  }
  // Le retour retrouve la recherche telle quelle.
  if (searching.value) await navigateTo({ query: searchState() }, { replace: true })
  await navigateTo(pageOf({ product, name, quantity, sentence, photo, meal, shopping }))
}

// Fenêtre rétrécie, ou adresse ouverte sur un téléphone : pas de place pour le volet, la page le remplace.
watchEffect(() => {
  if (!wide.value && sheetOpen.value) navigateTo(pageOf(sheet.value), { replace: true })
})

const choose = (name: string) => show({ name, quantity: asked.value.quantity })

/** Une ligne à zéro, gardée le temps d'annuler, ne s'ouvre pas. */
const open = ({ lots: [lot] }: StockLine) => lot && show({ product: lot.id })
/** Les lignes que montre le volet : le produit ouvert, ou ceux d'une idée de repas. */
const openLines = computed(() => {
  if (!wide.value) return []
  const idea = data.value.meals?.ideas.find(({ id }) => id === sheet.value.meal)
  return idea ? usedLines(idea, items.value ?? []) : [lineOf(items.value ?? [], sheet.value.product)?.id]
})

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
              v-if="freezers?.length"
              icone="repas"
              libelle="Idées de repas"
              variante="entete"
              etendu
              @click="show({ meal: '' })"
            />
            <UxBoutonIcone
              v-if="freezers?.length"
              icone="courses"
              :libelle="buy.length ? `Courses, ${buy.length} à acheter` : 'Courses'"
              texte="Courses"
              :compte="buy.length"
              variante="entete"
              etendu
              @click="show({ shopping: '' })"
            />
            <UxBoutonIcone
              icone="semaine"
              libelle="Vérifier"
              variante="entete"
              vers="/verification"
              etendu
            />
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
              dictee
              photo
              @dicter="show({ sentence: '' })"
              @photographier="show({ photo: '' })"
              @ecrire="searchFromHeader"
              @valider="writing && choose(asked.name)"
            />
          </template>
          <UxEtatReseau :texte="describeConnection(connection, waiting)" />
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
    <UxEncart
      v-for="notice in data.notices"
      :key="notice.id"
      :texte="notice.message"
      action="Compris"
      @agir="store.dismiss(notice.id)"
    />
    <template v-if="!searching">
      <UxPhraseEnAttente
        v-for="sentence in sentences"
        :key="sentence.id"
        :phrase="sentence"
        @ouvrir="show({ sentence: sentence.id })"
        @supprimer="forget(sentence)"
      />
      <UxPhotoEnAttente
        v-for="photo in photos"
        :key="photo.id"
        :photo="photo"
        @ouvrir="show({ photo: photo.id })"
        @supprimer="forgetPhoto(photo)"
      />
    </template>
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
          :ouverte="openLines.includes(item.id)"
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
                :ouverte="openLines.includes(item.id)"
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
      <UxEncart
        v-if="leaveAnyway && unsent"
        :texte="`${unsent} en attente. Si vous vous déconnectez maintenant, tout ce qui n’est pas envoyé sera perdu.`"
        action="Se déconnecter quand même"
        refus="Rester"
        :desactive="leaving.pending.value"
        @agir="leaving.submit()"
        @refuser="leaveAnyway = false"
      />
      <UxBouton
        v-else
        variante="discret"
        :desactive="leaving.pending.value"
        @click="leaving.submit()"
      >
        Se déconnecter
      </UxBouton>
    </template>

    <template
      v-if="wide && sheetOpen"
      #volet
    >
      <UxVolet
        :key="sheetKind.key"
        :libelle="sheetKind.label"
        @fermer="closeSheet"
      >
        <UxEcranProduit
          v-if="sheet.product"
          :id="sheet.product"
          @fini="closeSheet"
        />
        <UxEcranDictee
          v-else-if="sheet.sentence !== undefined"
          :phrase="sheet.sentence"
          @fini="closeSearch"
        />
        <UxEcranPhoto
          v-else-if="sheet.photo !== undefined"
          :gardee="sheet.photo"
          @fini="closeSearch"
          @ecrire="navigateTo({ query: { q: '' } }, { replace: true })"
        />
        <UxEcranRepas
          v-else-if="sheet.meal !== undefined"
          :idee="sheet.meal"
          @choisir="show({ meal: $event })"
          @fini="closeSheet"
        />
        <UxEcranCourses
          v-else-if="sheet.shopping !== undefined"
          :ranger="sheet.shopping !== ''"
          @choisir="show({ shopping: $event ? 'ranger' : '' })"
          @fini="closeSheet"
        />
        <UxEcranRangement
          v-else
          :nom="sheet.name"
          :quantite="sheet.quantity"
          @range="closeSearch"
        />
      </UxVolet>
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
        @agir="applyUpdate"
        @fermer="dismissUpdate"
      />
    </template>
    <template
      v-if="freezers?.length"
      #pied
    >
      <UxBarreAction
        v-model="query"
        scan
        dictee
        :protegee="message !== null"
        @dicter="show({ sentence: '' })"
        @scanner="navigateTo('/scanner')"
        @ecrire="search"
        @valider="writing && choose(asked.name)"
      />
    </template>
  </UxEcran>
</template>
