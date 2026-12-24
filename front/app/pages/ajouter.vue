<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import { longDate } from '~/lib/dates'
import type { Draft } from '~/lib/draft'
import { draftBestBefore, draftErrors, ITEM_NAME_MAX_LENGTH, MAX_QUANTITY, newDraft } from '~/lib/draft'
import { lineOf } from '~/lib/stock'
import { describeProduct } from '~/lib/suggestions'

/** Vérifier un produit, puis le ranger. Tout est deviné d'avance : un appui suffit pour un produit connu. */
definePageMeta({ middleware: 'household' })

const categoryOptions = categories.map(category => ({ valeur: category, libelle: categoryNames[category] }))

const route = useRoute()
const name = computed(() => String(route.query.nom ?? ''))
const asked = computed(() => Number(route.query.quantite) > 1 ? `${route.query.quantite} ${name.value}` : name.value)

const { household } = useHousehold()
const { freezers, load: loadFreezers } = useFreezers()
const { items, load: loadItems, add, move } = useItems()
const { offer } = useUndo()

const draft = ref<Draft>()
const loading = useSubmission(async () => {
  // Venu de l'accueil, tout est déjà là.
  await Promise.all([freezers.value ?? loadFreezers(), items.value ?? loadItems()])
  draft.value = newDraft(describeProduct(name.value, { items: items.value ?? [], freezers: freezers.value ?? [] }), Number(route.query.quantite))
})
onMounted(() => household.value && loading.submit())

const freezer = computed(() => freezers.value?.find(({ compartments }) => compartments.some(({ id }) => id === draft.value?.compartmentId)))
const freezerId = computed({
  get: () => freezer.value?.id ?? '',
  set: (id) => {
    const first = freezers.value?.find(other => other.id === id)?.compartments[0]
    if (draft.value && first && id !== freezer.value?.id) draft.value.compartmentId = first.id
  },
})

const advisedOn = computed(() => draft.value ? draftBestBefore(draft.value) : '')
const bestBeforeField = computed({
  get: () => advisedOn.value,
  set: (date) => {
    if (draft.value) draft.value.manualBestBefore = date
  },
})

const checked = ref(false)
const errors = computed(() => checked.value && draft.value ? draftErrors(draft.value) : {})

const chosenFreezer = useState('chosen-freezer', () => '')
const saving = useSubmission(async () => {
  checked.value = true
  if (!draft.value || Object.keys(errors.value).length) return

  const { itemId, name, quantity, compartmentId } = draft.value
  await add(draft.value)
  chosenFreezer.value = freezerId.value
  const compartment = freezer.value?.compartments.find(({ id }) => id === compartmentId)
  // Le produit est enregistré : une panne ici ne doit pas inviter à recommencer.
  await loadItems().catch(() => {})
  // Un même produit déjà dans ce tiroir se cumule : le message dit le total.
  const total = lineOf(items.value ?? [], itemId)?.quantity ?? quantity
  offer(`Rangé dans ${compartment?.name} : ${quantity} × ${name.trim()}${total > quantity ? `, ${total} en tout` : ''}`, async () => {
    await move(itemId, 'correction', -quantity)
    await loadItems()
  })
  await navigateTo('/', { replace: true })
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
        <UxChoix
          v-if="freezers && freezers.length > 1"
          v-model="freezerId"
          libelle="Congélateur"
          :options="freezers.map(({ id, name: libelle }) => ({ valeur: id, libelle }))"
        />
        <UxChoix
          v-model="draft.compartmentId"
          libelle="Emplacement"
          :options="(freezer?.compartments ?? []).map(({ id, name: libelle }) => ({ valeur: id, libelle }))"
          :erreur="errors.compartmentId"
        />
        <UxChoix
          v-model="draft.category"
          libelle="Catégorie"
          :options="categoryOptions"
        />
        <UxChamp
          v-model="draft.name"
          libelle="Nom"
          autocomplete="off"
          :maxlength="ITEM_NAME_MAX_LENGTH"
          :erreur="errors.name"
        />
        <UxChamp
          v-model="draft.weight"
          libelle="Poids en grammes (facultatif)"
          inputmode="numeric"
          autocomplete="off"
          :erreur="errors.weight"
        />
        <UxChamp
          v-model="draft.frozenOn"
          libelle="Congelé le"
          type="date"
          :erreur="errors.frozenOn"
        />
        <UxChamp
          v-model="bestBeforeField"
          libelle="À finir avant le"
          type="date"
          :erreur="errors.manualBestBefore"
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
