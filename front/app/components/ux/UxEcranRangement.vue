<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import { longDate } from '~/lib/dates'
import type { Draft } from '~/lib/draft'
import { draftBestBefore, draftErrors, MAX_QUANTITY, newDraft } from '~/lib/draft'
import { readBarcode } from '~/lib/scan'
import { describeProduct } from '~/lib/suggestions'

/**
 * Vérifier un produit, puis le ranger. Tout est deviné d'avance : un appui suffit pour un produit connu.
 * Une page sur téléphone, un UxVolet à côté du stock sur grand écran.
 */
const { nom, quantite = 1, code = '', categorie, poids } = defineProps<{
  nom: string
  quantite?: number
  /** Le code-barres scanné, gardé avec le produit : le prochain scan le reconnaîtra. */
  code?: string
  /** La catégorie et le poids donnés par le scan. */
  categorie?: Category
  poids?: number
}>()

/** Le produit est enregistré, et « Annuler » proposé. */
const emit = defineEmits<{ range: [] }>()

const asked = computed(() => quantite > 1 ? `${quantite} ${nom}` : nom)

const { household } = useHousehold()
const { freezers } = useFreezers()
const { items, load } = useItems()
const { putAway } = useEntry()

const draft = ref<Draft>()
const loading = useSubmission(async () => {
  await load()
  const suggestion = describeProduct(nom, { items: items.value ?? [], freezers: freezers.value ?? [] }, categorie)
  draft.value = newDraft({ ...suggestion, weight: poids, barcode: readBarcode(code) }, quantite)
})
onMounted(() => household.value && loading.submit())

const advisedOn = computed(() => draft.value ? draftBestBefore(draft.value) : '')

const checked = ref(false)
const errors = computed(() => checked.value && draft.value ? draftErrors(draft.value) : {})

const saving = useSubmission(async () => {
  checked.value = true
  if (!draft.value || Object.keys(errors.value).length) return false

  await putAway(draft.value)
  emit('range')
}, { once: true })
const failure = computed(() => saving.errors.value.message
  || Object.values(saving.errors.value.fields)[0]
  || (Object.keys(errors.value).length ? 'Il reste un champ à corriger.' : ''))
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="C’est bien ça&nbsp;?"
        :retour="code ? '/scanner' : { path: '/', query: { q: asked } }"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <template v-if="freezers?.length === 0">
      <UxTexte>Votre foyer n’a pas de congélateur.</UxTexte>
      <UxBouton vers="/congelateurs">
        En ajouter un
      </UxBouton>
    </template>
    <template v-else-if="draft">
      <UxCarte
        :titre="draft.name || 'Sans nom'"
        :sous-titre="categoryNames[draft.category]"
      >
        <template #action>
          <UxQuantite
            v-model="draft.quantity"
            :libelle="draft.name"
            :max="MAX_QUANTITY"
          />
        </template>
        <UxPile espace="serre">
          <UxTexte v-if="advisedOn">
            À finir avant le {{ longDate(advisedOn) }}
          </UxTexte>
          <UxTexte niveau="discret">
            Durées conseillées, pas une règle sanitaire.
          </UxTexte>
        </UxPile>
      </UxCarte>

      <UxFormulaire @valider="saving.submit()">
        <UxChampsArticle
          v-model="draft"
          :congelateurs="freezers ?? []"
          :erreurs="errors"
        />
      </UxFormulaire>
    </template>

    <template #pied>
      <UxPile>
        <UxErreur :texte="failure" />
        <UxBouton
          icone="valider"
          :desactive="!draft || saving.pending.value"
          @click="saving.submit()"
        >
          Ranger
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
