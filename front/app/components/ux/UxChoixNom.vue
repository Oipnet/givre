<script setup lang="ts">
import { sameName } from '~/lib/freezers'

/**
 * Choix d'un nom : un appui sur une suggestion, ou « Autre nom » pour l'écrire.
 * Émet `choisir`. `pris` liste les noms déjà utilisés, retirés des suggestions et refusés.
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
const erreur = ref('')

const dejaPris = (nom: string) => pris.some(autre => sameName(autre, nom))
const restantes = computed(() => suggestions.filter(nom => !dejaPris(nom)))

watch(saisie, () => {
  erreur.value = ''
})

/** Choisit le nom écrit. Rend `false` s'il est refusé ; un champ vide n'est pas une erreur ici. */
function valider(): boolean {
  const nom = saisie.value.trim()
  if (nom && dejaPris(nom)) {
    erreur.value = 'Ce nom est déjà utilisé.'
    return false
  }
  if (nom) emit('choisir', nom)
  saisie.value = ''
  ouvert.value = false
  return true
}

defineExpose({ valider })
</script>

<template>
  <div class="flex flex-col gap-3.5">
    <div class="flex flex-wrap gap-2.5">
      <button
        v-for="nom in restantes"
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
        :erreur="erreur"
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
