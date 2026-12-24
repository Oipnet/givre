<script setup lang="ts">
import { describeCompartments, NAME_MAX_LENGTH, nextCompartmentName } from '~/lib/freezers'

/** Un congélateur : son nom et ses emplacements. */
definePageMeta({ middleware: 'household' })

const id = String(useRoute().params.id)
const { household } = useHousehold()
const { freezers, load, addCompartment, change, remove } = useFreezers()
const freezer = computed(() => freezers.value?.find(freezer => freezer.id === id))
const compartmentNames = computed(() => freezer.value?.compartments.map(({ name }) => name) ?? [])

const { pending, errors, submit } = useSubmission((action: () => Promise<unknown>) => action())
onMounted(() => household.value && submit(load))

/** Ce qui est ouvert : le congélateur ou un emplacement, par son identifiant. Un seul à la fois. */
const editing = ref('')
const removing = ref(false)
const name = ref('')

function edit(target: Freezer | Compartment) {
  errors.value = { fields: {}, message: '' }
  editing.value = target.id
  removing.value = false
  name.value = target.name
}

/** Agit sur ce qui est ouvert, puis le ferme, sauf si la personne a déjà ouvert autre chose entre-temps. */
const submitEdited = (action: (target: string) => Promise<unknown>) => submit(async () => {
  const target = editing.value
  await action(target)
  if (editing.value === target) editing.value = ''
})

const rename = (kind: 'freezers' | 'compartments') => submitEdited(target => change(kind, target, { name: name.value }))
const removeCompartment = () => submitEdited(target => remove('compartments', target))

const removeFreezer = () => submit(async () => {
  await remove('freezers', id)
  await navigateTo('/congelateurs', { replace: true })
})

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
    <template v-if="freezer">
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
                @click="removeCompartment"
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
          @click="removeFreezer"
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
