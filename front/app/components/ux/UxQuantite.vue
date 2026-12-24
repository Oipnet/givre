<script setup lang="ts">
/** Réglage d'un nombre d'unités. `libelle` nomme ce qui est compté. */
const { min = 1, max = Infinity } = defineProps<{
  libelle: string
  min?: number
  max?: number
}>()

const quantite = defineModel<number>({ required: true })
</script>

<template>
  <div
    role="group"
    :aria-label="libelle"
    class="flex shrink-0 items-center gap-1"
  >
    <UxBoutonIcone
      icone="moins"
      :libelle="`Un de moins, ${libelle}`"
      variante="touche"
      :desactive="quantite <= min"
      @click="quantite--"
    />
    <output class="min-w-10 text-center text-3xl font-semibold">{{ quantite }}</output>
    <UxBoutonIcone
      icone="plus"
      :libelle="`Un de plus, ${libelle}`"
      variante="touche"
      :desactive="quantite >= max"
      @click="quantite++"
    />
  </div>
</template>
