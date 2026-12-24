<script setup lang="ts">
/** Avis avec une action, qui reste jusqu'à ce qu'on y réponde. Se place dans l'emplacement `message` de UxEcran. */
defineProps<{
  texte: string
  action: string
}>()

const emit = defineEmits<{ agir: [], fermer: [] }>()

/** Il peut apparaître sous le pouce, sur un « −1 » : il ignore d'abord les appuis, comme UxAnnulation. */
const DELAI_TOUCHER = 600
const touchable = ref(false)
let attente: ReturnType<typeof setTimeout>
onMounted(() => {
  attente = setTimeout(() => {
    touchable.value = true
  }, DELAI_TOUCHER)
})
onUnmounted(() => clearTimeout(attente))
</script>

<template>
  <div
    role="status"
    class="flex min-h-17 flex-wrap items-center gap-2 rounded-2xl bg-encre p-1.5 pl-4.5 text-fond"
    :class="touchable && 'pointer-events-auto'"
  >
    <span class="min-w-40 flex-1 py-1">{{ texte }}</span>
    <div class="ml-auto flex items-center gap-1.5">
      <button
        type="button"
        class="min-h-14 rounded-xl bg-fond px-4.5 font-semibold text-encre"
        :class="[UX_APPUI, UX_FOCUS_INTERIEUR]"
        @click="emit('agir')"
      >
        {{ action }}
      </button>
      <button
        type="button"
        aria-label="Plus tard"
        class="flex size-14 items-center justify-center rounded-xl"
        :class="[UX_APPUI, UX_FOCUS_INTERIEUR]"
        @click="emit('fermer')"
      >
        <UxIcone nom="fermer" />
      </button>
    </div>
  </div>
</template>
