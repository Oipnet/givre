<script setup lang="ts">
import type { Echeance } from './UxEcheance.vue'

/**
 * L'écran bleu d'une recherche qui prend quelques secondes : ce que Givre cherche, en grand.
 * Il remplace UxEcran, en plein écran ou dans un UxVolet.
 */
defineProps<{
  titre: string
  /** Trois au plus, pour tenir à l'écran. */
  produits: readonly { nom: string, echeance?: Echeance }[]
  /** Sous les produits. */
  suite?: string
  note: string
}>()

const emit = defineEmits<{ fermer: [] }>()

const dansVolet = inject(UX_VOLET, undefined) !== undefined
</script>

<template>
  <component
    :is="dansVolet ? 'div' : 'main'"
    class="flex flex-col bg-entete font-sans text-entete-encre"
    :class="dansVolet ? 'min-h-128 flex-1 overflow-y-auto' : 'min-h-dvh'"
  >
    <header class="flex items-center gap-2 pt-[max(1rem,env(safe-area-inset-top))] pr-3 pl-5 lg:mx-auto lg:w-full lg:max-w-2xl">
      <h1
        role="status"
        class="flex-1 text-lg font-medium"
      >
        {{ titre }}
      </h1>
      <UxBoutonIcone
        icone="fermer"
        libelle="Annuler la recherche"
        variante="onglet"
        @click="emit('fermer')"
      />
    </header>
    <div class="flex flex-1 flex-col items-start gap-6 px-5 py-7 lg:mx-auto lg:w-full lg:max-w-2xl">
      <div
        v-for="{ nom, echeance } in produits"
        :key="nom"
        class="flex max-w-full flex-col items-start gap-2"
      >
        <p
          class="max-w-full leading-tight font-semibold tracking-tight wrap-break-word"
          :class="dansVolet ? 'text-2xl' : 'text-4xl'"
        >
          {{ nom }}
        </p>
        <UxEcheance
          v-if="echeance"
          v-bind="echeance"
        />
      </div>
      <p
        v-if="suite"
        class="text-xl"
      >
        {{ suite }}
      </p>
    </div>
    <UxGivre />
    <div class="bg-fond px-5 pt-1.5 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <!-- Seul mouvement de l'écran : il dit que la recherche continue. -->
      <p class="text-center text-discret motion-safe:animate-pulse">
        {{ note }}
      </p>
    </div>
  </component>
</template>
