<script setup lang="ts">
/** Barre du bas : scanner, écrire, dicter. Se place dans l'emplacement `pied` de UxEcran. */
const texte = defineModel<string>({ default: '' })

const emit = defineEmits<{ scanner: [], ecrire: [], dicter: [] }>()
</script>

<template>
  <div class="flex items-center gap-2.5">
    <UxBoutonIcone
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
    >
    <UxBoutonIcone
      icone="micro"
      libelle="Dicter"
      variante="action"
      taille="geante"
      @click="emit('dicter')"
    />
  </div>
</template>
