<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import { longDate } from '~/lib/dates'
import { deadline } from '~/lib/stock'

/** La fiche d'un produit dans son tiroir. L'adresse nomme un de ses lots. */
definePageMeta({ middleware: 'household' })

const id = String(useRoute().params.id)
const { household } = useHousehold()
const { load, item, line, lots, single, place, photo, savePhoto, removePhoto } = useProduct(() => id)

const loading = useSubmission(load)
onMounted(() => household.value && loading.submit())

const { message, undo } = useUndo()
const { takeOut, putBack } = useExit()
const photoChange = useSubmission((action: () => Promise<void>) => action())

/** Venu de la recherche, le retour la retrouve telle quelle. */
const from = String(useRouter().options.history.state.back ?? '')
const back = from.startsWith('/?') ? from : '/'

const details = computed(() => {
  if (!single.value) return []
  const { frozenOn, bestBefore, category, weight, addedBy } = single.value
  return [
    { nom: 'Congelé le', valeur: longDate(frozenOn) },
    { nom: 'À finir avant le', valeur: longDate(bestBefore) },
    { nom: 'Catégorie', valeur: categoryNames[category] },
    ...(weight ? [{ nom: 'Poids', valeur: `${weight.toLocaleString('fr')} g` }] : []),
    { nom: 'Ajouté par', valeur: addedBy ?? 'Un ancien membre' },
  ]
})

async function takeOne() {
  if (!line.value) return
  const last = line.value.quantity === 1
  void takeOut(line.value)
  if (last) await navigateTo(back, { replace: true })
}
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        :titre="line?.name ?? 'Produit'"
        :sous-titre="place"
        :retour="back"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <UxTexte v-if="line === undefined && !loading.pending.value && !loading.errors.value.message && household">
      Ce produit n’existe plus.
    </UxTexte>
    <template v-if="line && item">
      <UxFiche
        :quantite="line.quantity"
        :echeance="line.quantity ? deadline(line.bestBefore) : undefined"
        :details="details"
      />
      <UxPile v-if="lots.length > 1">
        <UxTexte niveau="section">
          {{ lots.length }} lots, le plus urgent en premier
        </UxTexte>
        <UxLigneOrdre
          v-for="lot in lots"
          :key="lot.id"
          :nom="`${lot.quantity} × congelé le ${longDate(lot.frozenOn)}`"
          :detail="`À finir avant le ${longDate(lot.bestBefore)}. Ajouté par ${lot.addedBy ?? 'un ancien membre'}.`"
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
