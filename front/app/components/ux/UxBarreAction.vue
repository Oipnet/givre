<script setup lang="ts">
/** Barre du bas : scanner, écrire, dicter. Se place dans l'emplacement `pied` de UxEcran. */
defineProps<{
  /** Affiche le bouton « Scanner un code-barres ». */
  scan?: boolean
  /** Affiche le bouton « Dicter ». */
  dictee?: boolean
}>()

const texte = defineModel<string>({ default: '' })

/** `ecrire` : le champ est touché ou rempli. `valider` : touche Entrée. */
const emit = defineEmits<{ scanner: [], ecrire: [], valider: [], dicter: [] }>()
</script>

<template>
  <div class="flex items-center gap-2.5">
    <UxBoutonIcone
      v-if="scan"
      icone="scanner"
      libelle="Scanner un code-barres"
      taille="grande"
      @click="emit('scanner')"
    />
    <input
      v-model="texte"
      type="text"
      enterkeyhint="search"
      autocomplete="off"
      aria-label="Chercher ou ajouter"
      placeholder="Chercher, ajouter"
      class="h-16 min-w-0 flex-1 rounded-2xl border-2 border-trait bg-fond px-3.5 text-lg font-medium text-encre placeholder:text-discret"
      :class="UX_FOCUS"
      @focus="emit('ecrire')"
      @click="emit('ecrire')"
      @input="emit('ecrire')"
      @keydown.enter="emit('valider')"
    >
    <UxBoutonIcone
      v-if="dictee"
      icone="micro"
      libelle="Dicter"
      variante="action"
      taille="geante"
      @click="emit('dicter')"
    />
  </div>
</template>
