<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/**
 * En-tête bleu bordé de givre. `actions` reçoit des UxBoutonIcone,
 * l'emplacement par défaut des UxOnglets ou un état comme « Hors ligne ».
 * `recherche` reçoit un UxBarreAction, visible sur grand écran seulement.
 * Sur grand écran, il suit la disposition de son UxEcran. Dans un UxVolet, il se réduit au titre et à une croix.
 */
defineProps<{
  titre: string
  sousTitre?: string
  /** Écran où mène le bouton « Retour ». Sans lui, pas de bouton. */
  retour?: RouteLocationRaw
}>()

const fermer = inject(UX_VOLET, undefined)
</script>

<template>
  <header
    v-if="fermer"
    class="flex items-start gap-3 py-4 pr-4 pl-5"
  >
    <div class="min-w-0 flex-1 pt-1.5">
      <h2 class="text-3xl leading-tight font-bold tracking-tight wrap-break-word">
        {{ titre }}
      </h2>
      <p
        v-if="sousTitre"
        class="pt-1 text-discret"
      >
        {{ sousTitre }}
      </p>
    </div>
    <UxBoutonIcone
      icone="fermer"
      libelle="Fermer le volet"
      @click="fermer()"
    />
  </header>
  <header
    v-else
    class="relative bg-entete pt-[max(1rem,env(safe-area-inset-top))] text-entete-encre moities:flex moities:flex-col moities:justify-between moities:gap-8 moities:overflow-hidden moities:pt-16"
  >
    <div
      class="lg:mx-auto lg:flex lg:w-full lg:max-w-(--largeur) lg:flex-wrap lg:items-center lg:gap-x-4 lg:px-4 moities:mx-0 moities:block moities:max-w-none moities:pr-20 moities:pl-18"
    >
      <div
        v-if="retour"
        class="px-3 pb-4 lg:p-0 moities:pb-7"
      >
        <UxBoutonIcone
          icone="retour"
          libelle="Retour"
          variante="onglet"
          :vers="retour"
        />
      </div>
      <div class="flex items-center gap-1 pr-3 min-[24rem]:gap-2 pl-5 lg:min-w-0 lg:flex-1 lg:p-0">
        <h1
          class="min-w-0 flex-1 text-3xl leading-tight font-bold tracking-tight wrap-break-word lg:text-4xl moities:text-5xl xl:moities:text-6xl"
          :class="$slots.recherche && 'lg:flex-none lg:pr-4'"
        >
          {{ titre }}
        </h1>
        <div
          v-if="$slots.recherche"
          class="hidden lg:mr-auto lg:block lg:max-w-xl lg:flex-1"
        >
          <slot name="recherche" />
        </div>
        <slot name="actions" />
      </div>
      <p
        v-if="sousTitre"
        class="px-5 pt-2 text-base lg:basis-full lg:px-0 lg:text-lg moities:pt-4 moities:text-xl"
      >
        {{ sousTitre }}
      </p>
      <div
        v-if="$slots.default"
        class="px-3 pt-2 lg:basis-full lg:px-0"
      >
        <slot />
      </div>
    </div>
    <UxDessinCongelateur class="mx-auto hidden h-[56dvh] min-h-0 max-w-full moities:block" />
    <UxGivre />
  </header>
</template>
