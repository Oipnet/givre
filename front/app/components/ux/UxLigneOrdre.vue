<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router'
import { NuxtLink } from '#components'

/** Élément d'une liste qu'on range : le nom l'ouvre, les flèches le déplacent. */
const { premier, dernier } = defineProps<{
  nom: string
  detail?: string
  /** Écran ouvert par le nom. Sans lui, la ligne émet `ouvrir`. */
  vers?: RouteLocationRaw
  /** En haut de la liste : ne peut pas monter. */
  premier?: boolean
  /** En bas de la liste : ne peut pas descendre. */
  dernier?: boolean
  desactive?: boolean
}>()

const emit = defineEmits<{ ouvrir: [], monter: [], descendre: [] }>()
</script>

<template>
  <div class="flex items-center gap-1.5 rounded-[1.25rem] bg-tiroir p-2.5 text-encre">
    <component
      :is="vers ? NuxtLink : 'button'"
      v-bind="vers ? { to: vers } : { type: 'button' }"
      class="flex min-h-14 min-w-0 flex-1 items-center gap-2 rounded-xl pl-2 text-left"
      :class="[UX_APPUI, UX_FOCUS]"
      @click="vers || emit('ouvrir')"
    >
      <span class="min-w-0 flex-1">
        <span class="block text-lg leading-tight font-semibold wrap-break-word">{{ nom }}</span>
        <span
          v-if="detail"
          class="mt-0.5 block text-discret"
        >{{ detail }}</span>
      </span>
      <UxIcone
        :nom="vers ? 'suivant' : 'modifier'"
        :taille="22"
      />
    </component>
    <template v-if="!premier || !dernier">
      <UxBoutonIcone
        icone="monter"
        :libelle="`Monter ${nom}`"
        variante="touche"
        :desactive="premier || desactive"
        @click="emit('monter')"
      />
      <UxBoutonIcone
        icone="descendre"
        :libelle="`Descendre ${nom}`"
        variante="touche"
        :desactive="dernier || desactive"
        @click="emit('descendre')"
      />
    </template>
  </div>
</template>
