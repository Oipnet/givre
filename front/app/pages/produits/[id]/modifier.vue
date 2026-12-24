<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import type { Draft } from '~/lib/draft'
import { draftErrors, draftOf, MAX_QUANTITY } from '~/lib/draft'

/** Modifier un lot, le déplacer, ou corriger sa quantité. */
definePageMeta({ middleware: 'household' })

const id = String(useRoute().params.id)
const card = useSheetAddress(id)
const { household } = useHousehold()
const { freezers } = useFreezers()
const { update, load: loadItems } = useItems()
const { load, item, place } = useProduct(() => id)

const draft = ref<Draft>()
/** Le lot à l'ouverture : seul ce que la personne change ensuite est envoyé. */
let original: Item | undefined
const loading = useSubmission(async () => {
  await load()
  original = item.value
  draft.value = original && draftOf(original)
})
onMounted(() => household.value && loading.submit())

const checked = ref(false)
const errors = computed(() => checked.value && draft.value ? draftErrors(draft.value) : {})

const router = useRouter()
const saving = useSubmission(async () => {
  checked.value = true
  if (!draft.value || !original || Object.keys(errors.value).length) return

  await update(draft.value, original)
  // Le lot est enregistré : une panne ici ne doit pas inviter à recommencer.
  await loadItems().catch(() => {})
  const from = String(router.options.history.state.back ?? '')
  if (from === card || from.startsWith('/produits/')) router.back()
  else await navigateTo(card, { replace: true })
})
const failure = computed(() => saving.errors.value.message
  || Object.values(saving.errors.value.fields)[0]
  || (Object.keys(errors.value).length ? 'Il reste un champ à corriger.' : ''))
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="Modifier"
        :sous-titre="place"
        :retour="card"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <template v-if="draft">
      <UxCarte
        :titre="draft.name || 'Sans nom'"
        :sous-titre="categoryNames[draft.category]"
      >
        <template #action>
          <UxQuantite
            v-model="draft.quantity"
            :libelle="draft.name"
            :min="0"
            :max="MAX_QUANTITY"
          />
        </template>
        <UxTexte niveau="discret">
          Comptez ce qu’il reste : l’historique garde la correction.
        </UxTexte>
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
          Enregistrer
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
