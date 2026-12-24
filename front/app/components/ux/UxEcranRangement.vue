<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import { longDate } from '~/lib/dates'
import type { Draft } from '~/lib/draft'
import { draftBestBefore, draftErrors, MAX_QUANTITY, newDraft } from '~/lib/draft'
import { lineOf } from '~/lib/stock'
import { describeProduct } from '~/lib/suggestions'

/**
 * Vérifier un produit, puis le ranger. Tout est deviné d'avance : un appui suffit pour un produit connu.
 * Une page sur téléphone, un UxVolet à côté du stock sur grand écran.
 */
const { nom, quantite = 1 } = defineProps<{
  nom: string
  quantite?: number
}>()

/** Le produit est enregistré, et « Annuler » proposé. */
const emit = defineEmits<{ range: [] }>()

const asked = computed(() => quantite > 1 ? `${quantite} ${nom}` : nom)

const { household } = useHousehold()
const { freezers, load: loadFreezers } = useFreezers()
const { items, load: loadItems, add, move } = useItems()
const { offer } = useUndo()

const draft = ref<Draft>()
const loading = useSubmission(async () => {
  // Venu de l'accueil, tout est déjà là.
  await Promise.all([freezers.value ?? loadFreezers(), items.value ?? loadItems()])
  draft.value = newDraft(describeProduct(nom, { items: items.value ?? [], freezers: freezers.value ?? [] }), quantite)
})
onMounted(() => household.value && loading.submit())

const advisedOn = computed(() => draft.value ? draftBestBefore(draft.value) : '')

const checked = ref(false)
const errors = computed(() => checked.value && draft.value ? draftErrors(draft.value) : {})

const chosenFreezer = useState('chosen-freezer', () => '')
const saving = useSubmission(async () => {
  checked.value = true
  if (!draft.value || Object.keys(errors.value).length) return

  const { itemId, name, quantity, compartmentId } = draft.value
  await add(draft.value)
  const freezer = freezers.value?.find(({ compartments }) => compartments.some(({ id }) => id === compartmentId))
  const compartment = freezer?.compartments.find(({ id }) => id === compartmentId)
  chosenFreezer.value = freezer?.id ?? ''
  // Le produit est enregistré : une panne ici ne doit pas inviter à recommencer.
  await loadItems().catch(() => {})
  // Un même produit déjà dans ce tiroir se cumule : le message dit le total.
  const total = lineOf(items.value ?? [], itemId)?.quantity ?? quantity
  offer(`Rangé dans ${compartment?.name} : ${quantity} × ${name.trim()}${total > quantity ? `, ${total} en tout` : ''}`, async () => {
    await move(itemId, 'correction', -quantity)
    await loadItems()
  })
  emit('range')
})
const failure = computed(() => saving.errors.value.message
  || Object.values(saving.errors.value.fields)[0]
  || (Object.keys(errors.value).length ? 'Il reste un champ à corriger.' : ''))
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="C’est bien ça&nbsp;?"
        :retour="{ path: '/', query: { q: asked } }"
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
