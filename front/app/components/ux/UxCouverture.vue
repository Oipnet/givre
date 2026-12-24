<script setup lang="ts">
/** Haut des écrans vus avant la connexion : le nom de l'appli, une phrase et un congélateur ouvert. */
defineProps<{
  titre: string
  sousTitre?: string
}>()
</script>

<template>
  <header class="relative mb-3 flex flex-1 flex-col justify-between gap-6 overflow-hidden bg-entete pt-[max(2rem,env(safe-area-inset-top))] text-entete-encre moities:mb-0 moities:pt-16">
    <div class="px-6 moities:pr-20 moities:pl-18">
      <h1 class="text-6xl leading-none font-bold tracking-tighter moities:text-8xl">
        {{ titre }}
      </h1>
      <p
        v-if="sousTitre"
        class="mt-3 text-xl moities:text-2xl"
      >
        {{ sousTitre }}
      </p>
    </div>
    <UxDessinCongelateur class="h-[30dvh] max-h-90 w-full moities:mx-auto moities:h-[56dvh] moities:max-h-none moities:min-h-0 moities:w-auto moities:max-w-full" />
    <UxGivre bord="droite" />
  </header>
</template>
