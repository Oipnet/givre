<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/**
 * En-tête bleu bordé de givre. `actions` reçoit des UxBoutonIcone,
 * l'emplacement par défaut des UxOnglets ou un état comme « Hors ligne ».
 */
defineProps<{
  titre: string
  sousTitre?: string
  /** Écran où mène le bouton « Retour ». Sans lui, pas de bouton. */
  retour?: RouteLocationRaw
}>()
</script>

<template>
  <header class="bg-entete pt-[max(1rem,env(safe-area-inset-top))] text-entete-encre">
    <div
      v-if="retour"
      class="px-3 pb-4"
    >
      <UxBoutonIcone
        icone="retour"
        libelle="Retour"
        variante="onglet"
        :vers="retour"
      />
    </div>
    <div class="flex items-center gap-2 pr-3 pl-5">
      <h1 class="min-w-0 flex-1 text-3xl leading-tight font-bold tracking-tight wrap-break-word">
        {{ titre }}
      </h1>
      <slot name="actions" />
    </div>
    <p
      v-if="sousTitre"
      class="px-5 pt-2 text-base"
    >
      {{ sousTitre }}
    </p>
    <div
      v-if="$slots.default"
      class="px-3 pt-2"
    >
      <slot />
    </div>
    <svg
      aria-hidden="true"
      class="-mb-px block h-10 w-full text-fond"
      viewBox="0 0 390 40"
      preserveAspectRatio="none"
    >
      <path
        fill="currentColor"
        d="M0 40V24C14 20 22 25 34 19C47 12 55 17 68 20C84 24 92 9 110 7C128 5 136 18 152 20C170 22 178 14 194 16C212 18 220 27 238 24C256 21 262 6 282 5C300 4 308 17 324 20C342 23 352 12 366 13C378 14 384 19 390 18V40Z"
      />
    </svg>
  </header>
</template>
