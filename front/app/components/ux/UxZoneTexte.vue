<script setup lang="ts">
/** Champ de plusieurs lignes. Entrée valide, comme dans un champ simple. */
const { curseur } = defineProps<{
  libelle: string
  aide?: string
  maxlength?: number
  /** Place le curseur dans le champ à l'ouverture. */
  curseur?: boolean
}>()

const texte = defineModel<string>({ default: '' })

const emit = defineEmits<{ valider: [] }>()

const id = useId()
const champ = useTemplateRef('champ')
// Un UxVolet qui s'ouvre prend d'abord le curseur.
onMounted(() => curseur && nextTick(() => champ.value?.focus()))
</script>

<template>
  <div class="flex flex-col gap-2">
    <label
      :for="id"
      class="font-medium"
    >{{ libelle }}</label>
    <textarea
      :id="id"
      ref="champ"
      v-model="texte"
      rows="4"
      enterkeyhint="done"
      :maxlength="maxlength"
      :aria-describedby="aide ? `${id}-note` : undefined"
      class="w-full resize-none rounded-2xl border-2 border-trait bg-fond px-4 py-3 text-lg font-medium text-encre"
      :class="UX_FOCUS"
      @keydown.enter.prevent="!$event.isComposing && emit('valider')"
    />
    <p
      v-if="aide"
      :id="`${id}-note`"
      class="text-discret"
    >
      {{ aide }}
    </p>
  </div>
</template>
