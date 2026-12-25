<script setup lang="ts">
/** Des noms à ajouter en un appui. Un nom touché est censé quitter la rangée. */
defineProps<{
  titre: string
  noms: readonly string[]
}>()

const emit = defineEmits<{ choisir: [nom: string] }>()

const id = useId()
</script>

<template>
  <section :aria-labelledby="id">
    <h2
      :id="id"
      class="px-3.5 font-semibold text-discret"
    >
      {{ titre }}
    </h2>
    <ul class="mt-2.5 flex flex-wrap gap-2 px-1.5">
      <li
        v-for="nom in noms"
        :key="nom"
        class="max-w-full"
      >
        <button
          type="button"
          class="flex min-h-13 max-w-full items-center gap-2 rounded-2xl bg-tiroir py-1 pr-4 pl-2.5 text-left font-semibold text-touche-encre"
          :class="[UX_APPUI, UX_FOCUS]"
          @click="emit('choisir', nom)"
        >
          <UxIcone
            nom="plus"
            :taille="22"
          />
          <span class="min-w-0 wrap-break-word">{{ nom }}</span>
        </button>
      </li>
    </ul>
  </section>
</template>
