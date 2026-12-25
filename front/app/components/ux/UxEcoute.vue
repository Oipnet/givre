<script setup lang="ts">
/**
 * L'écran bleu de la dictée : la phrase s'écrit pendant qu'on parle, puis reste affichée pendant l'analyse.
 * Il remplace UxEcran, en plein écran ou dans un UxVolet.
 */
defineProps<{
  phrase: string
  /** La phrase est complète : Givre cherche ses produits. */
  analyse?: boolean
}>()

const emit = defineEmits<{ fini: [], ecrire: [], fermer: [] }>()

const dansVolet = inject(UX_VOLET, undefined) !== undefined

const VAGUE = [18, 34, 52, 30, 64, 44, 84, 58, 100, 70, 92, 50, 76, 38, 60, 28, 46, 24, 14]
</script>

<template>
  <component
    :is="dansVolet ? 'div' : 'main'"
    class="flex flex-col bg-entete font-sans text-entete-encre"
    :class="dansVolet ? 'min-h-128 flex-1 overflow-y-auto' : 'min-h-dvh'"
  >
    <header class="flex items-center gap-2 pt-[max(1rem,env(safe-area-inset-top))] pr-3 pl-5 lg:mx-auto lg:w-full lg:max-w-2xl">
      <h1
        role="status"
        class="flex-1 text-lg font-medium"
      >
        {{ analyse ? 'Je cherche les produits…' : 'Je vous écoute' }}
      </h1>
      <UxBoutonIcone
        icone="fermer"
        libelle="Annuler la dictée"
        variante="onglet"
        @click="emit('fermer')"
      />
    </header>
    <p
      class="flex-1 px-5 py-7 leading-tight font-semibold tracking-tight wrap-break-word lg:mx-auto lg:w-full lg:max-w-2xl"
      :class="phrase.length > 160 || dansVolet ? 'text-2xl' : 'text-4xl'"
    >
      {{ phrase }}
      <span
        v-if="!phrase"
        class="text-2xl font-medium opacity-80"
      >« 3 steaks hachés et un sac de haricots verts, tiroir du haut »</span>
    </p>
    <div
      aria-hidden="true"
      class="flex h-28 items-center justify-center gap-1.5"
    >
      <span
        v-for="(hauteur, index) in VAGUE"
        :key="index"
        class="w-2 rounded-full bg-entete-encre motion-safe:animate-pulse"
        :class="analyse && 'opacity-60'"
        :style="{ height: `${analyse ? 14 : hauteur}%`, animationDelay: `${index * 90}ms` }"
      />
    </div>
    <UxGivre />
    <div class="bg-fond px-5 pt-1.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-encre">
      <div class="flex flex-col gap-1.5 lg:mx-auto lg:max-w-2xl">
        <UxBouton
          :desactive="analyse"
          @click="emit('fini')"
        >
          {{ analyse ? 'Un instant…' : 'J’ai fini' }}
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="emit('ecrire')"
        >
          {{ analyse ? 'Corriger la phrase' : 'Écrire à la place' }}
        </UxBouton>
      </div>
    </div>
  </component>
</template>
