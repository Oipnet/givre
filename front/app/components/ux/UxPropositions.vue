<script setup lang="ts">
/**
 * Produits à ajouter en un appui, collés au bas de l'écran : juste au-dessus du champ et du clavier,
 * sous le pouce. Sur grand écran, sous l'en-tête, en colonnes. Se place dans UxEcran, dont il prend la hauteur libre.
 */
defineProps<{
  libelle: string
  propositions: readonly { nom: string, detail: string }[]
  /** Nombre d'unités demandé, montré devant chaque nom à partir de deux. */
  quantite?: number
}>()

const emit = defineEmits<{ choisir: [nom: string] }>()
</script>

<template>
  <ul
    :aria-label="libelle"
    class="flex flex-1 flex-col justify-end gap-2 lg:grid lg:flex-none lg:grid-cols-[repeat(auto-fill,minmax(20rem,1fr))]"
  >
    <li
      v-for="{ nom, detail } in propositions"
      :key="nom"
    >
      <button
        type="button"
        class="flex min-h-16 w-full items-center gap-3.5 rounded-2xl bg-tiroir px-4 py-2 text-left text-encre"
        :class="[UX_APPUI, UX_FOCUS]"
        @click="emit('choisir', nom)"
      >
        <UxIcone
          nom="plus"
          class="shrink-0 text-touche-encre"
        />
        <span class="min-w-0">
          <span class="block text-lg leading-tight font-semibold wrap-break-word">{{ quantite && quantite > 1 ? `${quantite} × ${nom}` : nom }}</span>
          <span class="mt-0.5 block text-sm text-discret">{{ detail }}</span>
        </span>
      </button>
    </li>
  </ul>
</template>
