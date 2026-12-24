<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import type { Suggestion } from '~/lib/suggestions'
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
watch(searching, (open) => {
  if (!open) query.value = ''
})

const search = () => searching.value || navigateTo({ query: { q: '' } })
const closeSearch = () => navigateTo('/', { replace: true })

/** Sur grand écran, le stock reste affiché tant que rien n'est écrit. */
function searchFromHeader() {
  if (query.value.trim()) search()
  else if (searching.value) closeSearch()
}

const suggestions = computed(() => {
  const stock = { items: items.value ?? [], freezers: freezers.value ?? [] }
  const known = suggestProducts(query.value, stock)
  const written = writtenProduct(query.value, known, stock)
  return written ? [...known, written] : known
})

function describe({ category, compartmentId, quantity }: Suggestion) {
  const guess = [categoryNames[category], placeName(freezers.value ?? [], compartmentId)].filter(Boolean).join(', ')
  return quantity ? `${guess}. Il en reste ${quantity}.` : guess
}

async function choose(nom: string) {
  // Le bouton « retour » du téléphone retrouve la recherche telle quelle.
  await navigateTo({ query: { q: query.value } }, { replace: true })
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
          titre="Ajouter"
          :sous-titre="query.trim() ? undefined : 'Écrivez un nom, ou reprenez un produit.'"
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
    <UxPropositions
      v-if="searching"
      libelle="Produits à ajouter"
      :propositions="suggestions.map(suggestion => ({ nom: suggestion.name, detail: describe(suggestion) }))"
      @choisir="choose"
    />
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
