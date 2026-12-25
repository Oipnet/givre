<script setup lang="ts">
import type { SavedSentence } from '~/lib/dictation'

/** Une phrase gardée par l'appareil, à relire, à modifier ou à supprimer. */
const { phrase } = defineProps<{ phrase: SavedSentence }>()

const emit = defineEmits<{ ouvrir: [], supprimer: [] }>()

const etat = computed(() => {
  if (phrase.products) return { titre: 'Phrase à vérifier', action: 'Vérifier' }
  if (phrase.failed) return { titre: 'Phrase non comprise', action: 'Saisir les produits' }
  return { titre: 'Phrase en attente du réseau', action: 'Modifier' }
})
</script>

<template>
  <UxCarte :titre="etat.titre">
    <p class="text-lg wrap-break-word">
      « {{ phrase.text }} »
    </p>
    <UxPile sens="grille">
      <UxBouton
        variante="discret"
        @click="emit('supprimer')"
      >
        Supprimer
      </UxBouton>
      <UxBouton
        :variante="phrase.products || phrase.failed ? 'principal' : 'discret'"
        @click="emit('ouvrir')"
      >
        {{ etat.action }}
      </UxBouton>
    </UxPile>
  </UxCarte>
</template>
