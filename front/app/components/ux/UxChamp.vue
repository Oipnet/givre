<script setup lang="ts">
/** Champ de saisie. Les autres attributs (`autocomplete`, `inputmode`…) vont sur la balise <input>. */
defineOptions({ inheritAttrs: false })

const { type = 'text' } = defineProps<{
  libelle: string
  type?: 'text' | 'email' | 'password' | 'date'
  aide?: string
  erreur?: string
  desactive?: boolean
}>()

const valeur = defineModel<string>({ default: '' })

/** Sans maximum, le navigateur accepte une année à cinq ou six chiffres, qu'aucun calcul de date ne comprend. */
const DERNIER_JOUR = '9999-12-31'
const id = useId()
</script>

<template>
  <div class="flex flex-col gap-2">
    <label
      :for="id"
      class="font-medium"
    >{{ libelle }}</label>
    <input
      v-bind="$attrs"
      :id="id"
      v-model="valeur"
      :type="type"
      :max="type === 'date' ? DERNIER_JOUR : undefined"
      :disabled="desactive"
      :aria-invalid="!!erreur"
      :aria-describedby="erreur || aide ? `${id}-note` : undefined"
      class="h-15 w-full rounded-2xl border-2 bg-fond px-4 text-lg font-medium text-encre placeholder:text-discret disabled:bg-trait disabled:text-discret"
      :class="[erreur ? 'border-depasse' : 'border-trait', UX_FOCUS]"
    >
    <p
      v-if="erreur || aide"
      :id="`${id}-note`"
      :class="erreur ? 'font-medium text-depasse' : 'text-discret'"
    >
      {{ erreur || aide }}
    </p>
  </div>
</template>
