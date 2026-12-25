<script setup lang="ts" generic="T extends string | number">
/** Un choix parmi quelques options, toutes visibles. Pour une longue rangée qui défile, voir UxFiltres. Des `detail` les mettent en deux colonnes. */
defineProps<{
  libelle: string
  options: readonly { valeur: T, libelle: string, detail?: string }[]
  erreur?: string
}>()

const choix = defineModel<T>({ required: true })

const id = useId()
</script>

<template>
  <div
    role="group"
    :aria-labelledby="id"
    :aria-describedby="erreur ? `${id}-note` : undefined"
    class="flex flex-col gap-2"
  >
    <p
      :id="id"
      class="font-medium"
    >
      {{ libelle }}
    </p>
    <div :class="options.some(({ detail }) => detail) ? 'grid grid-cols-2 gap-3' : 'flex flex-wrap gap-2'">
      <button
        v-for="option in options"
        :key="option.valeur"
        type="button"
        :aria-pressed="option.valeur === choix"
        class="min-h-14 rounded-2xl border-2 px-4 py-2 font-medium"
        :class="[option.valeur === choix ? 'border-action bg-action text-action-encre' : 'border-trait bg-fond text-encre', UX_APPUI, UX_FOCUS]"
        @click="choix = option.valeur"
      >
        {{ option.libelle }}
        <span
          v-if="option.detail"
          class="block text-base font-normal"
        >{{ option.detail }}</span>
      </button>
    </div>
    <p
      v-if="erreur"
      :id="`${id}-note`"
      class="font-medium text-depasse"
    >
      {{ erreur }}
    </p>
  </div>
</template>
