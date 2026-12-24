<script setup lang="ts">
/** Réglage du nombre d'emplacements d'un congélateur, avec son dessin. */
defineProps<{
  nom: string
  /** Ce qui est compté : « tiroir » ou « étagère ». */
  unite: string
  max?: number
}>()

const nombre = defineModel<number>({ required: true })

/** Au-delà, les tiroirs du dessin seraient trop fins pour se compter. */
const DESSINES = 8
</script>

<template>
  <div class="flex items-center gap-2.5 rounded-[1.25rem] bg-tiroir p-3.5 text-encre">
    <div
      aria-hidden="true"
      class="flex h-24 w-13 shrink-0 flex-col gap-1 rounded-lg bg-fond p-1.5"
    >
      <span
        v-for="index in Math.min(nombre, DESSINES)"
        :key="index"
        class="flex-1 rounded-t-sm rounded-b-md border-t-3 border-touche-encre bg-poignee"
      />
    </div>
    <div class="min-w-0 flex-1">
      <h2 class="text-lg leading-tight font-semibold wrap-break-word">
        {{ nom }}
      </h2>
      <p class="mt-1 text-discret">
        {{ nombre > 1 ? `${unite}s` : unite }}
      </p>
    </div>
    <UxQuantite
      v-model="nombre"
      :libelle="nom"
      :max="max"
    />
  </div>
</template>
