<script setup lang="ts">
/** Un tiroir et ses UxLigneArticle. Sans ligne, il affiche le texte `vide`. */
const { vide = 'Ce tiroir est vide.' } = defineProps<{
  nom: string
  vide?: string
}>()

const titreId = useId()
</script>

<template>
  <section
    :aria-labelledby="titreId"
    class="rounded-t-xl rounded-b-3xl border-t-5 border-poignee bg-tiroir pt-2.5 pr-3 pl-2"
  >
    <h2
      :id="titreId"
      class="px-2 pb-0.5 text-base font-medium text-discret"
    >
      {{ nom }}
    </h2>
    <slot>
      <p class="px-2 py-3.5 text-discret">
        {{ vide }}
      </p>
    </slot>
    <div
      aria-hidden="true"
      class="mx-auto mt-2 h-3 w-28 rounded-t-xl bg-poignee"
    />
  </section>
</template>
