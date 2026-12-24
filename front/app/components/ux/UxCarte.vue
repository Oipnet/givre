<script setup lang="ts">
/** Bloc de contenu. `action` se place à droite du titre, par exemple un UxQuantite. */
defineProps<{
  titre?: string
  sousTitre?: string
}>()
</script>

<template>
  <section class="flex flex-col gap-3.5 rounded-[1.25rem] bg-tiroir p-4 text-encre">
    <div
      v-if="titre || $slots.action"
      class="flex flex-wrap items-center justify-end gap-2"
    >
      <!-- Sur un petit téléphone, l'action passe dessous plutôt que de couper le titre. -->
      <div class="min-w-24 flex-1">
        <h2
          v-if="titre"
          class="text-xl leading-tight font-semibold wrap-break-word"
        >
          {{ titre }}
        </h2>
        <p
          v-if="sousTitre"
          class="mt-1 text-discret"
        >
          {{ sousTitre }}
        </p>
      </div>
      <slot name="action" />
    </div>
    <slot />
  </section>
</template>
