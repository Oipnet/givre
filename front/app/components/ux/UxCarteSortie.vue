<script setup lang="ts">
import { longDate } from '~/lib/dates'
import { placeName } from '~/lib/suggestions'

/** Un produit à sortir, et les lots où il sera pris. Sans lot, rien ne correspond dans le stock. */
const { lots, dit } = defineProps<{
  /** Ce qui a été dit. */
  dit: string
  nom: string
  /** Les noms du stock qui peuvent correspondre. */
  choix: readonly string[]
  /** Ce qui sera pris, dans l'ordre. */
  lots: readonly { item: Item, quantity: number }[]
  /** Tout ce qu'il en reste. */
  stock: number
  /** Ce qui a été demandé, peut-être plus que le stock. */
  demande: number
  congelateurs: readonly Freezer[]
}>()

const quantite = defineModel<number>({ required: true })

const emit = defineEmits<{ choisir: [nom: string], retirer: [] }>()

const pris = computed(() => lots.reduce((total, { quantity }) => total + quantity, 0))
</script>

<template>
  <UxCarte
    v-if="nom"
    :titre="nom"
    :sous-titre="`Il en reste ${stock}.`"
  >
    <template #action>
      <UxQuantite
        v-model="quantite"
        :libelle="nom"
        :max="stock"
      />
    </template>
    <UxChoix
      v-if="choix.length > 1"
      :model-value="nom"
      :libelle="`Lequel, pour « ${dit} » ?`"
      :options="choix.map(valeur => ({ valeur, libelle: valeur }))"
      @update:model-value="emit('choisir', $event)"
    />
    <ul class="flex flex-col gap-2">
      <li
        v-for="{ item, quantity } in lots"
        :key="item.id"
      >
        <p class="text-lg">
          {{ placeName(congelateurs, item.compartmentId) }} : {{ quantity }}
        </p>
        <p class="text-discret">
          Congelé le {{ longDate(item.frozenOn) }}
        </p>
      </li>
    </ul>
    <p
      v-if="demande > stock"
      class="font-medium"
    >
      Vous en avez demandé {{ demande }}, il n’en reste que {{ stock }}.
    </p>
    <p
      v-else-if="quantite > pris"
      class="font-medium"
    >
      Le reste sort déjà plus haut.
    </p>
    <UxBouton
      variante="discret"
      @click="emit('retirer')"
    >
      Ne pas sortir
    </UxBouton>
  </UxCarte>
  <UxCarte
    v-else
    :titre="dit"
  >
    <p class="text-lg">
      Rien de ce nom dans le stock&nbsp;: rien ne sortira.
    </p>
    <UxBouton
      variante="discret"
      @click="emit('retirer')"
    >
      Compris
    </UxBouton>
  </UxCarte>
</template>
