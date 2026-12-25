<script setup lang="ts">
/** La photo pendant que Claude la lit. Elle remplace UxEcran, en plein écran ou dans un UxVolet. */
defineProps<{ source: string }>()

const emit = defineEmits<{ annuler: [] }>()

const dansVolet = inject(UX_VOLET, undefined) !== undefined

/** « Annuler » arrive sous le doigt qui vient de prendre la photo : au début, il laisse passer un deuxième appui rapide. */
const DELAI_TOUCHER = 600
const touchable = ref(false)
const attente = setTimeout(() => {
  touchable.value = true
}, DELAI_TOUCHER)
onUnmounted(() => clearTimeout(attente))
</script>

<template>
  <UxEcran v-if="dansVolet">
    <template #entete>
      <UxEntete
        titre="Je regarde la photo"
        sous-titre="Quelques secondes suffisent."
      />
    </template>
    <img
      :src="source"
      alt="Votre photo"
      class="h-75 w-full rounded-2xl bg-tiroir object-cover motion-safe:animate-pulse"
    >
    <UxBouton
      variante="secondaire"
      @click="emit('annuler')"
    >
      Annuler
    </UxBouton>
  </UxEcran>
  <main
    v-else
    class="flex h-dvh flex-col bg-entete font-sans text-entete-encre"
  >
    <div class="relative min-h-0 flex-1 bg-camera">
      <img
        :src="source"
        alt="Votre photo"
        class="size-full object-cover"
      >
      <div class="absolute inset-x-0 bottom-0">
        <UxGivre couleur="entete" />
      </div>
    </div>
    <div class="flex flex-col gap-6 px-6 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:mx-auto lg:w-full lg:max-w-lg">
      <div role="status">
        <h1 class="text-4xl leading-tight font-bold tracking-tight">
          Je regarde la photo
        </h1>
        <!-- Seul mouvement de l'écran : il dit que la lecture continue. -->
        <p class="pt-2 text-lg motion-safe:animate-pulse">
          Quelques secondes suffisent.
        </p>
      </div>
      <button
        type="button"
        class="min-h-16 rounded-2xl bg-onglet px-4 text-lg font-semibold"
        :class="[!touchable && 'pointer-events-none', UX_APPUI, UX_FOCUS_ENTETE]"
        @click="emit('annuler')"
      >
        Annuler
      </button>
    </div>
  </main>
</template>
