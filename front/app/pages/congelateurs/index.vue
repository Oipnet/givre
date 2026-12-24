<script setup lang="ts">
import { compartmentNames, defaultLayout, describeCompartments, FREEZER_NAMES, NAME_MAX_LENGTH } from '~/lib/freezers'

/** Les congélateurs du foyer, dans l'ordre de l'accueil. */
definePageMeta({ middleware: 'household' })

const { household } = useHousehold()
const { freezers, load, add, change } = useFreezers()

const { pending, errors, submit } = useSubmission((action: () => Promise<unknown>) => action())
const errorMessage = computed(() => errors.value.message || Object.values(errors.value.fields)[0])
onMounted(() => household.value && submit(load))

const move = (freezer: Freezer, position: number) => submit(() => change('freezers', freezer.id, { position }))

const create = (name: string) => submit(async () => {
  const { id } = await add({ name, compartments: compartmentNames(defaultLayout(name)) })
  // La suite se règle sur l'écran du congélateur : nombre de tiroirs et noms.
  await navigateTo(`/congelateurs/${id}`)
})
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="Nos congélateurs"
        sous-titre="Dans l’ordre de l’accueil."
        retour="/foyer"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="errorMessage" />
    <template v-if="freezers">
      <UxLigneOrdre
        v-for="(freezer, index) in freezers"
        :key="freezer.id"
        :nom="freezer.name"
        :detail="describeCompartments(freezer.compartments.map(({ name }) => name))"
        :vers="`/congelateurs/${freezer.id}`"
        :premier="index === 0"
        :dernier="index === freezers.length - 1"
        :desactive="pending"
        @monter="move(freezer, index - 1)"
        @descendre="move(freezer, index + 1)"
      />
      <UxTexte niveau="section">
        En ajouter un
      </UxTexte>
      <UxChoixNom
        libelle="Nom du congélateur"
        :suggestions="FREEZER_NAMES"
        :pris="freezers.map(({ name }) => name)"
        :longueur="NAME_MAX_LENGTH"
        :desactive="pending"
        @choisir="create"
      />
    </template>
  </UxEcran>
</template>
