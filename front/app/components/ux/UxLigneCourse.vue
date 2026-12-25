<script setup lang="ts">
import { MAX_QUANTITY } from '~/lib/draft'

/**
 * Un produit de la liste de courses. Toucher la case ou le nom le met dans le panier, ou l'en ressort.
 * `ouverte` montre le réglage du nombre ; à zéro, le produit quitte la liste. Dans le panier, le nombre ne se change plus.
 */
defineProps<{
  nom: string
  note?: string
  quantite: number
  /** Il est dans le panier. */
  coche?: boolean
}>()

const ouverte = defineModel<boolean>('ouverte')

const emit = defineEmits<{
  cocher: []
  compter: [quantite: number]
}>()
</script>

<template>
  <div class="flex flex-wrap items-center justify-end gap-2 text-encre">
    <button
      type="button"
      role="checkbox"
      :aria-checked="!!coche"
      class="flex min-w-40 flex-1 items-center gap-3.5 rounded-xl py-1.5 text-left"
      :class="[coche ? 'min-h-14' : 'min-h-17', UX_APPUI, UX_FOCUS]"
      @click="emit('cocher')"
    >
      <span
        class="flex size-8.5 shrink-0 items-center justify-center rounded-[0.625rem]"
        :class="coche ? 'bg-action text-action-encre' : 'border-3 border-action bg-touche'"
      >
        <UxIcone
          v-if="coche"
          nom="valider"
          :taille="24"
        />
      </span>
      <span class="min-w-0">
        <span
          class="block text-lg leading-tight wrap-break-word"
          :class="coche ? 'font-medium text-discret line-through' : 'font-semibold'"
        >{{ nom }}</span>
        <span
          v-if="note && !coche"
          class="mt-1 block text-sm text-discret"
        >{{ note }}</span>
      </span>
    </button>
    <span
      v-if="coche"
      class="w-14 shrink-0 text-center text-lg text-discret"
    >{{ quantite }}</span>
    <UxQuantite
      v-else-if="ouverte"
      :model-value="quantite"
      :libelle="nom"
      :min="0"
      :max="MAX_QUANTITY"
      @update:model-value="emit('compter', $event)"
    />
    <button
      v-else
      type="button"
      :aria-label="`Quantité de ${nom} : ${quantite}, modifier`"
      class="h-14 w-14 shrink-0 rounded-2xl bg-touche text-xl font-semibold text-touche-encre"
      :class="[UX_APPUI, UX_FOCUS]"
      @click="ouverte = true"
    >
      {{ quantite }}
    </button>
  </div>
</template>
