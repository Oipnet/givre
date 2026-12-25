<script setup lang="ts">
/** En-tête de la vérification : la photo reste visible à côté du titre. Se place dans l'emplacement `entete` de UxEcran. */
defineProps<{
  titre: string
  sousTitre?: string
  /** Sans elle, ou dans un UxVolet, la photo est dans le contenu, en grand. */
  source?: string
}>()

const emit = defineEmits<{ fermer: [] }>()

const dansVolet = inject(UX_VOLET, undefined) !== undefined
</script>

<template>
  <UxEntete
    v-if="dansVolet"
    :titre="titre"
    :sous-titre="sousTitre"
  />
  <header
    v-else
    class="flex items-start gap-3.5 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-3.5 text-encre lg:mx-auto lg:w-full lg:max-w-(--largeur)"
  >
    <img
      v-if="source"
      :src="source"
      alt="Votre photo"
      class="size-18 shrink-0 rounded-2xl bg-tiroir object-cover lg:size-28"
    >
    <div class="min-w-0 flex-1 self-center">
      <h1
        class="leading-tight font-bold tracking-tight"
        :class="source ? 'text-2xl' : 'text-3xl'"
      >
        {{ titre }}
      </h1>
      <p
        v-if="sousTitre"
        class="pt-1 text-discret"
      >
        {{ sousTitre }}
      </p>
    </div>
    <UxBoutonIcone
      icone="fermer"
      libelle="Abandonner la photo"
      @click="emit('fermer')"
    />
  </header>
</template>
