<script setup lang="ts">
/** En-tête de la recherche : une réponse en grand, et un bouton qui la ferme. */
defineProps<{
  titre: string
  sousTitre?: string
}>()

const emit = defineEmits<{ fermer: [] }>()
</script>

<template>
  <header class="flex items-start gap-2 pt-[max(1rem,env(safe-area-inset-top))] pr-3 pb-3 pl-5 text-encre">
    <div class="min-w-0 flex-1">
      <h1 class="text-3xl leading-tight font-bold tracking-tight wrap-break-word">
        {{ titre }}
      </h1>
      <p
        v-if="sousTitre"
        class="pt-1.5 text-discret"
      >
        {{ sousTitre }}
      </p>
    </div>
    <UxBoutonIcone
      icone="fermer"
      libelle="Fermer la recherche"
      @click="emit('fermer')"
    />
  </header>
</template>
