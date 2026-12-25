<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { NuxtLink } from '#components'

const { variante = 'principal', type = 'button' } = defineProps<{
  variante?: 'principal' | 'secondaire' | 'discret'
  icone?: NomIcone
  type?: 'button' | 'submit'
  desactive?: boolean
  /** Plus haut, pour répondre d'un pouce devant le congélateur. */
  grand?: boolean
  /** Avec une destination, le bouton est un lien. `type` et `desactive` sont alors sans effet. */
  vers?: RouteLocationRaw
}>()

const CLASSES = {
  principal: 'min-h-16 bg-action text-lg text-action-encre',
  secondaire: 'min-h-16 bg-tiroir text-lg text-touche-encre',
  discret: 'min-h-14 text-base text-touche-encre',
} as const
</script>

<template>
  <component
    :is="vers ? NuxtLink : 'button'"
    v-bind="vers ? { to: vers } : { type, disabled: desactive }"
    class="flex w-full items-center justify-center gap-2.5 rounded-2xl px-4 py-2 text-center font-semibold"
    :class="[CLASSES[variante], grand && 'min-h-22! text-2xl!', UX_APPUI, UX_FOCUS]"
  >
    <UxIcone
      v-if="icone"
      :nom="icone"
    />
    <slot />
  </component>
</template>
