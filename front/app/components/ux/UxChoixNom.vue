<script setup lang="ts">
import { freeName, sameName } from '~/lib/freezers'

/**
 * Choix d'un nom : un appui sur une suggestion, ou « Autre nom » pour l'écrire.
 * Émet `choisir`. `pris` liste les noms déjà utilisés : on peut les reprendre, avec un numéro (« Cuisine 2 »).
 */
const { suggestions, pris = [], longueur = 80 } = defineProps<{
  suggestions: readonly string[]
  pris?: readonly string[]
  /** Nom du champ de « Autre nom ». */
  libelle: string
  longueur?: number
  desactive?: boolean
}>()

/** Le nom en cours d'écriture, vide une fois choisi. */
const saisie = defineModel<string>({ default: '' })

const emit = defineEmits<{ choisir: [nom: string] }>()

const ouvert = ref(false)

/** Les noms encore libres d'abord, puis ceux déjà utilisés, avec leur numéro. */
const proposes = computed(() => {
  const dejaPris = (nom: string) => pris.some(autre => sameName(autre, nom))
  return suggestions
    .toSorted((a, b) => Number(dejaPris(a)) - Number(dejaPris(b)))
    .map(nom => freeName(nom, pris))
})

/** Choisit le nom écrit. Un champ vide n'est pas une erreur ici. */
function valider() {
  if (saisie.value.trim()) emit('choisir', freeName(saisie.value, pris))
  saisie.value = ''
  ouvert.value = false
}

defineExpose({ valider })
</script>

<template>
  <div class="flex flex-col gap-3.5">
    <div class="flex flex-wrap gap-2.5">
      <button
        v-for="nom in proposes"
        :key="nom"
        type="button"
        :disabled="desactive"
        class="min-h-14 rounded-2xl border-2 border-trait bg-fond px-4 font-medium text-encre"
        :class="[UX_APPUI, UX_FOCUS]"
        @click="emit('choisir', nom)"
      >
        {{ nom }}
      </button>
      <button
        v-if="!ouvert"
        type="button"
        :disabled="desactive"
        class="min-h-14 rounded-2xl border-2 border-trait bg-fond px-4 font-medium text-encre"
        :class="[UX_APPUI, UX_FOCUS]"
        @click="ouvert = true"
      >
        Autre nom
      </button>
    </div>
    <UxFormulaire
      v-if="ouvert"
      @valider="valider"
    >
      <UxChamp
        v-model="saisie"
        :libelle="libelle"
        :maxlength="longueur"
        autocomplete="off"
        autofocus
      />
      <UxBouton
        type="submit"
        variante="secondaire"
        icone="plus"
        :desactive="desactive"
      >
        Ajouter
      </UxBouton>
    </UxFormulaire>
  </div>
</template>
