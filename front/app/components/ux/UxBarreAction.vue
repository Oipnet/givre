<script setup lang="ts">
/** Scanner, écrire, dicter. Se place dans l'emplacement `pied` de UxEcran, ou `recherche` de UxEntete. */
const { entete, protegee } = defineProps<{
  /** Posée sur l'en-tête bleu : la touche « / » y place le curseur. */
  entete?: boolean
  /** Affiche le bouton « Scanner un code-barres ». */
  scan?: boolean
  /** Affiche le bouton « Dicter ». */
  dictee?: boolean
  /** Affiche le bouton « Ajouter par photo ». Sur téléphone, on y arrive par le scanner. */
  photo?: boolean
  /**
   * Vrai si l'écran s'ouvre après une action, avec « Annuler ». Son bouton était au même endroit : au début, un deuxième
   * appui rapide ouvrirait la recherche, qui retire ce message.
   */
  protegee?: boolean
}>()

const DELAI_TOUCHER = 400
const touchable = ref(!protegee)
if (protegee) {
  const attente = setTimeout(() => {
    touchable.value = true
  }, DELAI_TOUCHER)
  onUnmounted(() => clearTimeout(attente))
}

const texte = defineModel<string>({ default: '' })

/** `ecrire` : le champ est touché ou rempli. `valider` : touche Entrée. */
const emit = defineEmits<{ scanner: [], ecrire: [], valider: [], dicter: [], photographier: [] }>()

const champ = useTemplateRef<HTMLInputElement>('champ')

function raccourci(event: KeyboardEvent) {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
  if ((event.target as Element).closest?.('input, textarea, select, [contenteditable]')) return
  // Sur téléphone, la barre de l'en-tête existe mais ne se voit pas.
  if (!champ.value?.checkVisibility()) return
  event.preventDefault()
  champ.value.focus()
}

if (entete) {
  onMounted(() => window.addEventListener('keydown', raccourci))
  onUnmounted(() => window.removeEventListener('keydown', raccourci))
}
</script>

<template>
  <div
    class="flex items-center gap-2.5"
    :class="!touchable && 'pointer-events-none'"
  >
    <UxBoutonIcone
      v-if="scan"
      icone="scanner"
      libelle="Scanner un code-barres"
      taille="grande"
      @click="emit('scanner')"
    />
    <div class="relative min-w-0 flex-1">
      <input
        ref="champ"
        v-model="texte"
        type="text"
        enterkeyhint="search"
        autocomplete="off"
        aria-label="Chercher ou ajouter"
        placeholder="Chercher, ajouter"
        class="h-16 w-full rounded-2xl border-2 border-trait bg-fond px-3.5 text-lg font-medium text-encre placeholder:text-discret"
        :class="entete ? UX_FOCUS_ENTETE : UX_FOCUS"
        :aria-keyshortcuts="entete ? '/' : undefined"
        @focus="emit('ecrire')"
        @click="emit('ecrire')"
        @input="emit('ecrire')"
        @keydown.enter="emit('valider')"
      >
      <kbd
        v-if="entete && !texte"
        aria-hidden="true"
        class="pointer-events-none absolute inset-y-0 right-3.5 my-auto h-fit rounded-lg border-2 border-trait px-2.5 py-0.5 font-sans font-medium text-discret"
      >/</kbd>
    </div>
    <UxBoutonIcone
      v-if="dictee"
      icone="micro"
      libelle="Dicter"
      :variante="entete ? 'touche' : 'action'"
      :taille="entete ? 'grande' : 'geante'"
      @click="emit('dicter')"
    />
    <UxBoutonIcone
      v-if="photo"
      icone="photo"
      libelle="Ajouter par photo"
      variante="touche"
      taille="grande"
      @click="emit('photographier')"
    />
  </div>
</template>
