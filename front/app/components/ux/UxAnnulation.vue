<script setup lang="ts">
/**
 * Message suivi de « Annuler », qui disparaît seul.
 * Il se place dans l'emplacement `message` de UxEcran et y reste, même sans message :
 * les lecteurs d'écran n'annoncent que ce qui change dans une zone déjà présente.
 * Affecter un nouvel objet relance le délai, même si le texte est identique.
 */
const DELAI = 6000

const message = defineModel<{ texte: string } | null>({ required: true })

const emit = defineEmits<{ annuler: [] }>()

watch(message, (courant, _precedent, onCleanup) => {
  if (!courant) return
  const minuterie = setTimeout(() => {
    message.value = null
  }, DELAI)
  onCleanup(() => clearTimeout(minuterie))
}, { immediate: true })

function annuler() {
  message.value = null
  emit('annuler')
}
</script>

<template>
  <div role="status">
    <div
      v-if="message"
      class="flex items-center gap-2 rounded-2xl bg-encre py-1.5 pr-1.5 pl-4.5 text-fond"
    >
      <span class="min-w-0 flex-1 wrap-break-word">{{ message.texte }}</span>
      <button
        type="button"
        class="min-h-14 shrink-0 rounded-xl bg-fond px-4.5 font-semibold text-encre"
        :class="[UX_APPUI, UX_FOCUS_INTERIEUR]"
        @click="annuler"
      >
        Annuler
      </button>
    </div>
  </div>
</template>
