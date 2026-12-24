<script setup lang="ts">
import type { FreezerLayout } from '~/lib/freezers'
import { compartmentNames, defaultLayout, FREEZER_NAMES, MAX_COMPARTMENTS, NAME_MAX_LENGTH } from '~/lib/freezers'

/** Première ouverture, en trois étapes : le foyer, ses congélateurs, leurs tiroirs. Tout est enregistré à la fin. */
definePageMeta({
  // Une personne qui a déjà un foyer, créé ici ou rejoint, n'a rien à faire dans l'assistant.
  middleware: async () => {
    const { household, load } = useHousehold()
    await load().catch(() => {})
    if (household.value) return navigateTo('/')
  },
})

const { account, logout } = useAccount()
const { household, load, create } = useHousehold()

const householdName = ref('La maison')
const nameError = ref('')
const freezers = ref<(FreezerLayout & { name: string })[]>([])
const otherName = ref('')
const nameChoice = useTemplateRef<{ valider: () => boolean }>('nameChoice')

const route = useRoute()
// L'étape est dans l'adresse, pour le bouton « retour » du téléphone. Une page rechargée reprend au début.
const step = computed(() => {
  const asked = Number(route.query.etape)
  if (asked === 3 && freezers.value.length) return 3
  return asked >= 2 && started.value ? 2 : 1
})
const started = ref(false)
watch(step, () => window.scrollTo(0, 0))

const goTo = (etape: number) => navigateTo({ query: { etape } })

function toFreezers() {
  nameError.value = householdName.value.trim() ? '' : 'Donnez un nom au foyer.'
  if (nameError.value) return
  started.value = true
  goTo(2)
}

function addFreezer(name: string) {
  freezers.value.push({ name, ...defaultLayout(name) })
}

function toCompartments() {
  // Un nom écrit mais pas encore ajouté compte aussi.
  if (nameChoice.value?.valider() && freezers.value.length) goTo(3)
}

const { pending, errors, submit } = useSubmission(async () => {
  // Si la réponse d'un premier essai s'est perdue, le foyer existe déjà : ne pas en créer un second.
  await load()
  if (!household.value) {
    await create({
      name: householdName.value,
      freezers: freezers.value.map(freezer => ({ name: freezer.name, compartments: compartmentNames(freezer) })),
    })
  }
  await navigateTo('/', { replace: true })
})
const errorMessage = computed(() => errors.value.message || Object.values(errors.value.fields)[0])

const logoutSubmission = useSubmission(logout)
</script>

<template>
  <UxEcran
    v-if="step === 1"
    disposition="moities"
  >
    <template #entete>
      <UxEntete
        :titre="account ? `Bonjour ${account.firstName}` : 'Bienvenue'"
        sous-titre="Les membres du foyer voient le même stock."
      />
    </template>

    <UxFormulaire @valider="toFreezers">
      <UxChamp
        v-model="householdName"
        libelle="Nom du foyer"
        autocomplete="off"
        :maxlength="NAME_MAX_LENGTH"
        :erreur="nameError"
      />
    </UxFormulaire>
    <UxErreur :texte="logoutSubmission.errors.value.message" />
    <UxBouton
      variante="discret"
      :desactive="logoutSubmission.pending.value"
      @click="logoutSubmission.submit()"
    >
      Se déconnecter
    </UxBouton>

    <template #pied>
      <UxPile>
        <UxTexte
          niveau="discret"
          centre
        >
          Étape 1 sur 3
        </UxTexte>
        <UxBouton @click="toFreezers">
          Continuer
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>

  <UxEcran
    v-else-if="step === 2"
    disposition="moities"
  >
    <template #entete>
      <UxEntete
        titre="Où sont vos congélateurs&nbsp;?"
        sous-titre="Un nom que tout le monde comprend à la maison."
        :retour="{ query: { etape: 1 } }"
      />
    </template>

    <UxCarte
      v-for="(freezer, index) in freezers"
      :key="freezer.name"
      :titre="freezer.name"
    >
      <template #action>
        <UxBoutonIcone
          icone="fermer"
          :libelle="`Retirer ${freezer.name}`"
          @click="freezers.splice(index, 1)"
        />
      </template>
    </UxCarte>
    <UxTexte niveau="section">
      {{ freezers.length ? 'En ajouter un' : 'Choisissez-en au moins un' }}
    </UxTexte>
    <UxChoixNom
      ref="nameChoice"
      v-model="otherName"
      libelle="Nom du congélateur"
      :suggestions="FREEZER_NAMES"
      :pris="freezers.map(freezer => freezer.name)"
      :longueur="NAME_MAX_LENGTH"
      @choisir="addFreezer"
    />

    <template #pied>
      <UxPile>
        <UxTexte
          niveau="discret"
          centre
        >
          Étape 2 sur 3
        </UxTexte>
        <UxBouton
          :desactive="!freezers.length && !otherName.trim()"
          @click="toCompartments"
        >
          Continuer
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>

  <UxEcran
    v-else
    disposition="moities"
  >
    <template #entete>
      <UxEntete
        titre="Combien de tiroirs&nbsp;?"
        sous-titre="Vous pourrez les renommer plus tard."
        :retour="{ query: { etape: 2 } }"
      />
    </template>

    <UxNombreTiroirs
      v-for="freezer in freezers"
      :key="freezer.name"
      v-model="freezer.count"
      :nom="freezer.name"
      :unite="freezer.kind.toLowerCase()"
      :max="MAX_COMPARTMENTS"
    />

    <template #pied>
      <UxPile>
        <UxErreur :texte="errorMessage" />
        <UxTexte
          niveau="discret"
          centre
        >
          Étape 3 sur 3
        </UxTexte>
        <UxBouton
          :desactive="pending"
          @click="submit()"
        >
          Ouvrir Givre
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
