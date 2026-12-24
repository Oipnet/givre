<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { NuxtLink } from '#components'

/** Bouton réduit à une icône. `entete` et `onglet` se posent sur l'en-tête bleu. */
const { variante = 'tiroir', taille = 'normale' } = defineProps<{
  icone: NomIcone
  /** Lu par les lecteurs d'écran, puisque l'icône n'a pas de texte. */
  libelle: string
  variante?: 'tiroir' | 'touche' | 'action' | 'entete' | 'onglet'
  taille?: 'normale' | 'grande' | 'geante'
  desactive?: boolean
  /** Écrit aussi le libellé à côté de l'icône, sur grand écran. */
  etendu?: boolean
  /** Avec une destination, le bouton est un lien. `desactive` est alors sans effet. */
  vers?: RouteLocationRaw
}>()

const CLASSES_VARIANTE = {
  tiroir: `bg-tiroir text-touche-encre ${UX_FOCUS}`,
  touche: `bg-touche text-touche-encre ${UX_FOCUS}`,
  action: `bg-action text-action-encre ${UX_FOCUS}`,
  entete: `text-entete-encre ${UX_FOCUS_ENTETE}`,
  onglet: `bg-onglet text-entete-encre ${UX_FOCUS_ENTETE}`,
} as const

const TAILLES = {
  normale: { classe: 'size-14 rounded-2xl', icone: 28 },
  grande: { classe: 'size-16 rounded-2xl', icone: 32 },
  geante: { classe: 'size-19 rounded-full', icone: 38 },
} as const
</script>

<template>
  <component
    :is="vers ? NuxtLink : 'button'"
    v-bind="vers ? { to: vers } : { type: 'button', disabled: desactive }"
    :aria-label="libelle"
    class="flex shrink-0 items-center justify-center"
    :class="[CLASSES_VARIANTE[variante], TAILLES[taille].classe, etendu && 'lg:w-auto lg:gap-2.5 lg:bg-onglet lg:px-4', UX_APPUI]"
  >
    <UxIcone
      :nom="icone"
      :taille="TAILLES[taille].icone"
    />
    <span
      v-if="etendu"
      class="hidden font-semibold lg:inline"
    >{{ libelle }}</span>
  </component>
</template>
