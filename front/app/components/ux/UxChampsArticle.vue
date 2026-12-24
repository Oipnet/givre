<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import type { Draft, DraftErrors } from '~/lib/draft'
import { draftBestBefore, ITEM_NAME_MAX_LENGTH } from '~/lib/draft'

/** Les champs d'un article, à ajouter ou à modifier. Se place dans un UxFormulaire. */
const { congelateurs } = defineProps<{
  congelateurs: readonly Freezer[]
  erreurs: DraftErrors
}>()

const article = defineModel<Draft>({ required: true })

const categoryOptions = categories.map(category => ({ valeur: category, libelle: categoryNames[category] }))

const freezer = computed(() => congelateurs.find(({ compartments }) => compartments.some(({ id }) => id === article.value.compartmentId)))
const freezerId = computed({
  get: () => freezer.value?.id ?? '',
  set: (id) => {
    const first = congelateurs.find(other => other.id === id)?.compartments[0]
    if (first && id !== freezer.value?.id) article.value.compartmentId = first.id
  },
})

const bestBefore = computed({
  get: () => draftBestBefore(article.value),
  set: (date) => {
    article.value.manualBestBefore = date
  },
})
</script>

<template>
  <!-- Un seul groupe : l'espace entre les champs vient de UxFormulaire. -->
  <UxChoix
    v-if="congelateurs.length > 1"
    v-model="freezerId"
    libelle="Congélateur"
    :options="congelateurs.map(({ id, name: libelle }) => ({ valeur: id, libelle }))"
  />
  <UxChoix
    v-model="article.compartmentId"
    libelle="Emplacement"
    :options="(freezer?.compartments ?? []).map(({ id, name: libelle }) => ({ valeur: id, libelle }))"
    :erreur="erreurs.compartmentId"
  />
  <UxChoix
    v-model="article.category"
    libelle="Catégorie"
    :options="categoryOptions"
  />
  <UxChamp
    v-model="article.name"
    libelle="Nom"
    autocomplete="off"
    :maxlength="ITEM_NAME_MAX_LENGTH"
    :erreur="erreurs.name"
  />
  <UxChamp
    v-model="article.weight"
    libelle="Poids en grammes (facultatif)"
    inputmode="numeric"
    autocomplete="off"
    :erreur="erreurs.weight"
  />
  <UxChamp
    v-model="article.frozenOn"
    libelle="Congelé le"
    type="date"
    :erreur="erreurs.frozenOn"
  />
  <UxChamp
    v-model="bestBefore"
    libelle="À finir avant le"
    type="date"
    :erreur="erreurs.manualBestBefore"
  />
</template>
