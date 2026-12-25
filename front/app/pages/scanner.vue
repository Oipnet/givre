<script setup lang="ts">
import type { LookupFailure } from '~/composables/useBarcode'
import { categoryNames } from '~/lib/categories'
import { ITEM_NAME_MAX_LENGTH, MAX_QUANTITY, newDraft } from '~/lib/draft'
import { readLabelAddress } from '~/lib/labels'
import type { ScannedProduct } from '~/lib/scan'
import { readBarcode } from '~/lib/scan'
import { placeName } from '~/lib/suggestions'

/**
 * Scanner un emballage, puis le ranger ou le sortir.
 * Un produit déjà scanné par le foyer se range en un appui ; un nouveau passe par la vérification (`/ajouter`).
 * L'étiquette d'un plat maison ouvre sa fiche. L'onglet « Photo » ajoute plusieurs produits d'un coup (`/photo`).
 */
definePageMeta({ middleware: 'household' })

const { freezers } = useFreezers()
const { load } = useItems()
const { lookUp } = useBarcode()
const { putAway } = useEntry()
const { takeOutOldest } = useExit()

const FAILURES: Record<LookupFailure, string> = {
  unknown: 'Open Food Facts ne connaît pas ce produit.',
  offline: 'Sans réseau, Givre ne reconnaît que les produits déjà scannés.',
  unavailable: 'Open Food Facts ne répond pas.',
}

const loading = useSubmission(load)
// L'appareil a presque toujours une copie des articles. Sinon, le premier scan l'attend.
const loaded = loading.submit()

const barcode = ref('')
const product = ref<ScannedProduct>()
const failure = ref<LookupFailure>()
const quantity = ref(1)
const name = ref('')

const opening = ref(false)
const isUseful = ({ text }: ReadCode) => !!(readLabelAddress(text) ?? readBarcode(text))

async function read({ text }: ReadCode) {
  const labelled = readLabelAddress(text)
  if (labelled) {
    opening.value = true
    return navigateTo(labelledProduct(labelled), { replace: true })
  }
  const code = readBarcode(text)
  if (!code) return
  barcode.value = code
  await loaded
  const result = await lookUp(code)
  // La personne a repris le scan sans attendre la réponse.
  if (barcode.value !== code) return
  if (typeof result === 'string') failure.value = result
  else product.value = result
}

function restart() {
  barcode.value = ''
  product.value = undefined
  failure.value = undefined
  quantity.value = 1
  name.value = ''
}

const details = computed(() => {
  if (!product.value) return ''
  const { category, compartmentId, lots, quantity: stock } = product.value
  if (!stock) return [categoryNames[category], placeName(freezers.value ?? [], compartmentId)].filter(Boolean).join(', ')
  const places = new Set(lots.map(lot => placeName(freezers.value ?? [], lot.compartmentId)))
  return `Il en reste ${stock} : ${[...places].join(' ; ')}`
})

/** Vérifier le nom, la catégorie et le tiroir avant de ranger. */
function check({ name, category, weight }: Partial<ScannedProduct>) {
  return navigateTo({
    path: '/ajouter',
    query: { nom: name, quantite: quantity.value, code: barcode.value, categorie: category, poids: weight ?? undefined },
  }, { replace: true })
}

const storing = useSubmission(async () => {
  if (!product.value) return
  if (!product.value.known || !product.value.compartmentId) return check(product.value)
  await putAway(newDraft(product.value, quantity.value))
  await navigateTo('/', { replace: true })
})

const leaving = useSubmission(async () => {
  if (!product.value) return
  void takeOutOldest(product.value, quantity.value)
  await navigateTo('/', { replace: true })
})
</script>

<template>
  <UxLecteur
    titre="Scanner"
    consigne="Visez le code-barres ou l’étiquette."
    :formats="['ean_13', 'ean_8', 'upc_a', 'qr_code']"
    :accepte="isUseful"
    :pause="barcode !== '' || opening"
    @lu="read"
    @fermer="navigateTo('/', { replace: true })"
  >
    <template #modes>
      <UxModesCamera actif="code" />
    </template>
    <template v-if="product">
      <UxCarte
        :titre="product.name"
        :sous-titre="details"
      >
        <template #action>
          <UxQuantite
            v-model="quantity"
            :libelle="product.name"
            :max="MAX_QUANTITY"
          />
        </template>
        <UxTexte
          v-if="!product.known"
          niveau="discret"
        >
          D’après Open Food Facts.
        </UxTexte>
      </UxCarte>
      <UxErreur :texte="storing.errors.value.message" />
      <UxPile sens="grille">
        <UxBouton
          variante="secondaire"
          :desactive="!product.quantity || leaving.pending.value"
          @click="leaving.submit()"
        >
          Sortir
        </UxBouton>
        <UxBouton
          :desactive="storing.pending.value"
          @click="storing.submit()"
        >
          Ranger
        </UxBouton>
      </UxPile>
      <UxPile :sens="product.known ? 'grille' : 'colonne'">
        <UxBouton
          v-if="product.known"
          variante="discret"
          @click="check(product)"
        >
          Changer de tiroir
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="restart"
        >
          Scanner encore
        </UxBouton>
      </UxPile>
    </template>
    <template v-else-if="failure">
      <UxTexte niveau="section">
        {{ FAILURES[failure] }}
      </UxTexte>
      <UxFormulaire @valider="name.trim() && check({ name: name.trim() })">
        <UxChamp
          v-model="name"
          libelle="Nom du produit"
          aide="Givre le reconnaîtra au prochain scan."
          autocomplete="off"
          enterkeyhint="done"
          :maxlength="ITEM_NAME_MAX_LENGTH"
        />
        <UxBouton
          type="submit"
          :desactive="!name.trim()"
        >
          Continuer
        </UxBouton>
      </UxFormulaire>
      <UxBouton
        variante="discret"
        @click="restart"
      >
        Scanner encore
      </UxBouton>
    </template>
    <template v-else>
      <UxTexte v-if="barcode">
        Je cherche ce produit…
      </UxTexte>
      <UxErreur :texte="loading.errors.value.message" />
      <UxBouton
        variante="secondaire"
        :vers="{ path: '/', query: { q: '' } }"
      >
        Écrire le nom
      </UxBouton>
    </template>
  </UxLecteur>
</template>
