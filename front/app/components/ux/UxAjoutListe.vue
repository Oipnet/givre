<script setup lang="ts">
import { ITEM_NAME_MAX_LENGTH } from '~/lib/draft'

/** Un champ d'une ligne et son bouton « + ». Le clavier reste ouvert : on écrit souvent plusieurs produits de suite. */
defineProps<{ libelle: string }>()

const emit = defineEmits<{ ajouter: [texte: string] }>()

const texte = ref('')
const champ = useTemplateRef('champ')

function ajouter() {
  champ.value?.focus()
  if (!texte.value.trim()) return
  emit('ajouter', texte.value)
  texte.value = ''
}
</script>

<template>
  <form
    class="flex gap-2.5"
    @submit.prevent="ajouter"
  >
    <input
      ref="champ"
      v-model="texte"
      type="text"
      autocomplete="off"
      enterkeyhint="done"
      :maxlength="ITEM_NAME_MAX_LENGTH"
      :aria-label="libelle"
      :placeholder="libelle"
      class="h-16 min-w-0 flex-1 rounded-2xl border-2 border-trait bg-fond px-4 text-lg font-medium text-encre placeholder:text-discret"
      :class="UX_FOCUS"
    >
    <button
      type="submit"
      aria-label="Ajouter"
      class="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-tiroir text-touche-encre"
      :class="[UX_APPUI, UX_FOCUS]"
    >
      <UxIcone
        nom="plus"
        :taille="30"
      />
    </button>
  </form>
</template>
