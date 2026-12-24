<script setup lang="ts">
/**
 * Une ligne d'une liste de réglages, comme un membre du foyer. Avec `action`, un bouton se place à droite.
 * Avec `confirmation`, il faut toucher deux fois : la question remplace d'abord la ligne.
 */
const { titre, confirmation } = defineProps<{
  titre: string
  detail?: string
  /** Affiche l'initiale du titre dans un carré, pour une personne. */
  pastille?: boolean
  action?: string
  confirmation?: string
  desactive?: boolean
}>()

const emit = defineEmits<{ agir: [] }>()

const initiale = computed(() => [...titre][0]?.toLocaleUpperCase('fr'))
const demande = ref(false)

function toucher() {
  if (confirmation && !demande.value) {
    demande.value = true
    return
  }
  demande.value = false
  emit('agir')
}
</script>

<template>
  <div class="flex min-h-14 flex-wrap items-center gap-3">
    <span
      v-if="pastille && !demande"
      aria-hidden="true"
      class="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-action text-lg font-semibold text-action-encre"
    >{{ initiale }}</span>
    <p
      class="min-w-0 wrap-break-word"
      :class="demande ? 'basis-full text-lg font-semibold' : 'flex-1'"
      :role="demande ? 'alert' : undefined"
    >
      <template v-if="demande">
        {{ confirmation }}
      </template>
      <template v-else>
        <span class="block text-lg font-semibold">{{ titre }}</span>
        <span
          v-if="detail"
          class="block text-discret"
        >{{ detail }}</span>
      </template>
    </p>
    <div
      v-if="action"
      class="ml-auto flex gap-1.5"
    >
      <button
        v-if="demande"
        type="button"
        class="min-h-14 rounded-2xl px-4 font-semibold text-touche-encre"
        :class="[UX_APPUI, UX_FOCUS]"
        @click="demande = false"
      >
        Garder
      </button>
      <button
        type="button"
        :aria-label="`${action} : ${titre}`"
        :disabled="desactive"
        class="min-h-14 rounded-2xl px-4 font-semibold"
        :class="[demande ? 'bg-depasse text-depasse-encre' : 'bg-touche text-touche-encre', UX_APPUI, UX_FOCUS]"
        @click="toucher"
      >
        {{ action }}
      </button>
    </div>
  </div>
</template>
