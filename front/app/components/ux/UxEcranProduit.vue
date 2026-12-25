<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import { longDate } from '~/lib/dates'
import { MAX_QUANTITY } from '~/lib/draft'
import { shortCode } from '~/lib/labels'
import { deadline } from '~/lib/stock'

/** L'écran d'un produit dans son tiroir : une page sur téléphone, un UxVolet à côté du stock sur grand écran. */
const { id, etiquette } = defineProps<{
  /** Un des lots du produit. */
  id: string
  /** Ouverte par l'étiquette de ce lot : la personne le tient en main, c'est donc lui qui sort. */
  etiquette?: boolean
  /** Où mène le bouton « Retour ». Dans un volet, une croix le remplace. */
  retour?: string
}>()

/** La dernière unité vient de sortir. */
const emit = defineEmits<{ fini: [] }>()

const { household } = useHousehold()
const { sync } = useSync()
const { load, item, line, lots, single, place, photo, savePhoto, removePhoto } = useProduct(() => id)

const loading = useSubmission(async () => {
  await load()
  // Un autre téléphone vient peut-être de le ranger : seul le serveur peut dire qu'il n'existe pas.
  if (!item.value) await sync()
})
onMounted(() => household.value && loading.submit())

const { message, undo } = useUndo()
const { takeOut, putBack } = useExit()
const { minimumOf, setMinimum } = useShopping()
const minimum = computed({
  get: () => minimumOf(line.value?.name ?? ''),
  set: count => line.value && setMinimum(line.value.name, count),
})
const photoChange = useSubmission((action: () => Promise<void>) => action())

const details = computed(() => {
  if (!single.value) return []
  const { id, frozenOn, bestBefore, category, weight, addedBy } = single.value
  return [
    { nom: 'Congelé le', valeur: longDate(frozenOn) },
    { nom: 'À finir avant le', valeur: longDate(bestBefore) },
    { nom: 'Catégorie', valeur: categoryNames[category] },
    ...(weight ? [{ nom: 'Poids', valeur: `${weight.toLocaleString('fr')} g` }] : []),
    { nom: 'Ajouté par', valeur: addedBy ?? 'Un ancien membre' },
    { nom: 'Étiquette', valeur: shortCode(id) },
  ]
})

/** Le lot de l'étiquette scannée. Déjà vide, il laisse la place au plus urgent. */
const labelled = computed(() => etiquette ? lots.value.find(lot => lot.id === id) : undefined)

/** Celui qu'on vient sans doute de ranger, donc à étiqueter. Un UUID v7 commence par l'heure de création. */
const newest = computed(() => lots.value.toSorted((a, b) => b.id.localeCompare(a.id))[0])

function takeOne() {
  if (!line.value) return
  const last = line.value.quantity === 1
  void takeOut(line.value, labelled.value)
  if (last) emit('fini')
}
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        :titre="line?.name ?? 'Produit'"
        :sous-titre="place"
        :retour="retour"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <UxTexte v-if="line === undefined && !loading.pending.value && !loading.errors.value.message && household">
      Ce produit n’est pas dans votre foyer.
    </UxTexte>
    <template v-if="line && item">
      <UxFiche
        :quantite="line.quantity"
        :echeance="line.quantity ? deadline(line.bestBefore) : undefined"
        :details="details"
      />
      <UxTexte v-if="labelled && lots.length > 1">
        Vous avez scanné l’étiquette {{ shortCode(id) }} : «&nbsp;Sortir&nbsp;1&nbsp;» compte dans ce lot.
      </UxTexte>
      <UxPile v-if="lots.length > 1">
        <UxTexte niveau="section">
          {{ lots.length }} lots, le plus urgent en premier
        </UxTexte>
        <UxLigneOrdre
          v-for="lot in lots"
          :key="lot.id"
          :nom="`${lot.quantity} × congelé le ${longDate(lot.frozenOn)}`"
          :detail="`À finir avant le ${longDate(lot.bestBefore)}. Ajouté par ${lot.addedBy ?? 'un ancien membre'}. Étiquette ${shortCode(lot.id)}.`"
          :vers="`/produits/${lot.id}/modifier`"
          premier
          dernier
        />
      </UxPile>
      <UxPile :sens="single ? 'grille' : 'colonne'">
        <UxBouton
          v-if="single"
          variante="secondaire"
          icone="modifier"
          :vers="`/produits/${single.id}/modifier`"
        >
          Modifier
        </UxBouton>
        <UxBouton
          variante="secondaire"
          :vers="{ path: '/historique', query: { produit: id } }"
        >
          Historique
        </UxBouton>
      </UxPile>
      <UxBouton
        v-if="newest"
        variante="secondaire"
        icone="imprimer"
        :vers="`/produits/${newest.id}/etiquette`"
      >
        Étiquette
      </UxBouton>
      <UxCarte titre="Garder au moins">
        <template #action>
          <UxQuantite
            v-model="minimum"
            libelle="Garder au moins"
            :min="0"
            :max="MAX_QUANTITY"
          />
        </template>
        <UxTexte niveau="discret">
          {{ minimum ? 'En dessous, il va sur la liste de courses.' : 'Sans minimum, il ne va jamais seul sur la liste de courses.' }}
        </UxTexte>
      </UxCarte>
      <UxPhoto
        :source="photo"
        :description="line.name"
        :desactive="photoChange.pending.value"
        @choisir="fichier => photoChange.submit(() => savePhoto(fichier))"
        @retirer="photoChange.submit(removePhoto)"
      />
      <UxErreur :texte="photoChange.errors.value.message || photoChange.errors.value.fields.content" />
      <UxTexte niveau="discret">
        Durées conseillées, pas une règle sanitaire.
      </UxTexte>
    </template>

    <template #message>
      <UxAnnulation
        v-model="message"
        @annuler="undo"
      />
    </template>
    <template
      v-if="line && item"
      #pied
    >
      <UxActionsFiche
        :epuise="line.quantity === 0"
        @remettre="putBack(lots[0] ?? item)"
        @sortir="takeOne"
      />
    </template>
  </UxEcran>
</template>
