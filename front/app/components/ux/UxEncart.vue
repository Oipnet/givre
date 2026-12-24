<script setup lang="ts">
/**
 * Un encart dans la page, qui reste jusqu'à une réponse. Pour un avis au-dessus du pied, voir UxAvis.
 * Avec `refus`, c'est une question : `action` est alors sans retour, et `refus` laisse tout en place.
 */
defineProps<{
  texte: string
  action: string
  refus?: string
  desactive?: boolean
}>()

const emit = defineEmits<{ agir: [], refuser: [] }>()
</script>

<template>
  <section
    role="alert"
    class="flex flex-col gap-3 rounded-[1.25rem] bg-tiroir p-4 text-encre"
  >
    <p class="text-lg font-medium wrap-break-word">
      {{ texte }}
    </p>
    <div class="flex flex-wrap justify-end gap-1.5">
      <button
        v-if="refus"
        type="button"
        class="min-h-14 rounded-2xl px-4 font-semibold text-touche-encre"
        :class="[UX_APPUI, UX_FOCUS]"
        @click="emit('refuser')"
      >
        {{ refus }}
      </button>
      <button
        type="button"
        :disabled="desactive"
        class="min-h-14 rounded-2xl px-4 font-semibold"
        :class="[refus ? 'bg-depasse text-depasse-encre' : 'bg-touche text-touche-encre', UX_APPUI, UX_FOCUS]"
        @click="emit('agir')"
      >
        {{ action }}
      </button>
    </div>
  </section>
</template>
