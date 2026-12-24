<script setup lang="ts">
import { FetchError } from 'ofetch'
import { toFormErrors } from '~/lib/form-errors'
import { describeCompartments, NAME_MAX_LENGTH, nextCompartmentName } from '~/lib/freezers'

/** Un congélateur : son nom et ses emplacements. */
definePageMeta({ middleware: 'household' })

const id = String(useRoute().params.id)
const { household } = useHousehold()
const { freezers, load, addCompartment, change, remove: removePlace } = useFreezers()
const freezer = computed(() => freezers.value?.find(freezer => freezer.id === id))
const compartmentNames = computed(() => freezer.value?.compartments.map(({ name }) => name) ?? [])

const { pending, errors, submit } = useSubmission((action: () => Promise<unknown>) => action())
onMounted(() => household.value && submit(load))

/** Ce qui est ouvert : le congélateur ou un emplacement, par son identifiant. Un seul à la fois. */
const editing = ref('')
const removing = ref(false)
/** Un retrait en attente : il reste des articles, et la personne choisit où ils vont. */
const relocation = ref<{ kind: 'freezers' | 'compartments', id: string, message: string }>()
const name = ref('')

function edit(target: Freezer | Compartment) {
  errors.value = { fields: {}, message: '' }
  editing.value = target.id
  removing.value = false
  relocation.value = undefined
  name.value = target.name
}

/** Agit sur ce qui est ouvert, puis le ferme, sauf si la personne a déjà ouvert autre chose entre-temps. */
const submitEdited = (action: (target: string) => Promise<unknown>) => submit(async () => {
  const target = editing.value
  await action(target)
  if (editing.value === target) editing.value = ''
})

const rename = (kind: 'freezers' | 'compartments') => submitEdited(target => change(kind, target, { name: name.value }))

/** Où peuvent aller les articles : partout sauf dans ce qui est retiré, ce congélateur d'abord. */
const destinations = computed(() => {
  const { kind, id: removed } = relocation.value ?? {}
  return (freezers.value ?? [])
    .toSorted((a, b) => Number(b.id === id) - Number(a.id === id))
    .filter(({ id }) => kind !== 'freezers' || id !== removed)
    .flatMap(({ name, compartments }) => compartments
      .filter(({ id }) => id !== removed)
      .map(compartment => ({ id: compartment.id, label: `${name}, ${compartment.name}` })))
})

const remove = (kind: 'freezers' | 'compartments', target: string, moveTo?: string) => submit(async () => {
  try {
    await removePlace(kind, target, moveTo)
  }
  catch (error) {
    if (!(error instanceof FetchError) || error.statusCode !== 409) throw error
    relocation.value = { kind, id: target, message: toFormErrors(error).message }
    editing.value = ''
    removing.value = false
    return
  }
  relocation.value = undefined
  if (editing.value === target) editing.value = ''
  if (kind === 'freezers') await navigateTo('/congelateurs', { replace: true })
})

const placeName = (place: string) => `Retirer ${freezer.value?.compartments.find(({ id }) => id === place)?.name ?? freezer.value?.name}`

const move = (compartment: Compartment, position: number) => submit(() => change('compartments', compartment.id, { position }))
const add = (target: Freezer) => submit(() => addCompartment(target, nextCompartmentName(compartmentNames.value)))
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        :titre="freezer?.name ?? 'Congélateur'"
        sous-titre="Du haut vers le bas."
        retour="/congelateurs"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="errors.message" />
    <UxTexte v-if="freezers && !freezer">
      Ce congélateur n’existe plus.
    </UxTexte>
    <template v-if="freezer && relocation">
      <UxCarte
        :titre="placeName(relocation.id)"
        :sous-titre="relocation.message"
      >
        <UxBouton
          v-for="destination in destinations"
          :key="destination.id"
          :desactive="pending"
          @click="remove(relocation.kind, relocation.id, destination.id)"
        >
          {{ destination.label }}
        </UxBouton>
        <UxBouton
          v-if="!destinations.length"
          vers="/congelateurs"
        >
          Ajouter un congélateur
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="relocation = undefined"
        >
          Ne rien retirer
        </UxBouton>
      </UxCarte>
    </template>
    <template v-else-if="freezer">
      <template
        v-for="(compartment, index) in freezer.compartments"
        :key="compartment.id"
      >
        <UxCarte v-if="editing === compartment.id">
          <UxFormulaire @valider="rename('compartments')">
            <UxChamp
              v-model="name"
              libelle="Nom de l’emplacement"
              autocomplete="off"
              :maxlength="NAME_MAX_LENGTH"
              :erreur="errors.fields.name"
            />
            <UxBouton
              type="submit"
              :desactive="pending"
            >
              Enregistrer
            </UxBouton>
            <UxPile :sens="freezer.compartments.length > 1 ? 'grille' : 'colonne'">
              <UxBouton
                variante="discret"
                @click="editing = ''"
              >
                Annuler
              </UxBouton>
              <UxBouton
                v-if="freezer.compartments.length > 1"
                variante="discret"
                :desactive="pending"
                @click="remove('compartments', compartment.id)"
              >
                Retirer
              </UxBouton>
            </UxPile>
          </UxFormulaire>
        </UxCarte>
        <UxLigneOrdre
          v-else
          :nom="compartment.name"
          :premier="index === 0"
          :dernier="index === freezer.compartments.length - 1"
          :desactive="pending"
          @ouvrir="edit(compartment)"
          @monter="move(compartment, index - 1)"
          @descendre="move(compartment, index + 1)"
        />
      </template>
      <UxBouton
        variante="secondaire"
        icone="plus"
        :desactive="pending"
        @click="add(freezer)"
      >
        Ajouter {{ nextCompartmentName(compartmentNames) }}
      </UxBouton>

      <UxCarte v-if="editing === freezer.id">
        <UxFormulaire @valider="rename('freezers')">
          <UxChamp
            v-model="name"
            libelle="Nom du congélateur"
            autocomplete="off"
            :maxlength="NAME_MAX_LENGTH"
            :erreur="errors.fields.name"
          />
          <UxBouton
            type="submit"
            :desactive="pending"
          >
            Enregistrer
          </UxBouton>
          <UxBouton
            variante="discret"
            @click="editing = ''"
          >
            Annuler
          </UxBouton>
        </UxFormulaire>
      </UxCarte>
      <UxCarte
        v-else-if="removing"
        :titre="`Retirer ${freezer.name}\u00A0?`"
        :sous-titre="`Avec ${describeCompartments(compartmentNames)}, pour tout le foyer.`"
      >
        <UxBouton
          :desactive="pending"
          @click="remove('freezers', freezer.id)"
        >
          Retirer
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="removing = false"
        >
          Garder
        </UxBouton>
      </UxCarte>
      <UxPile
        v-else
        sens="grille"
      >
        <UxBouton
          variante="discret"
          @click="edit(freezer)"
        >
          Renommer le congélateur
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="editing = '', removing = true"
        >
          Retirer le congélateur
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
