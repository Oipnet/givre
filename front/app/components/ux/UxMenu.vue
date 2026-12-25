<script setup lang="ts" generic="T extends string">
/** Un choix dans une longue liste, avec le menu du téléphone. Pour quelques options, voir UxChoix. */
defineProps<{
  libelle: string
  options: readonly { valeur: T, libelle: string }[]
}>()

const choix = defineModel<T>({ required: true })

const id = useId()
</script>

<template>
  <div class="flex flex-col gap-2">
    <label
      :for="id"
      class="font-semibold"
    >{{ libelle }}</label>
    <div class="relative">
      <select
        :id="id"
        v-model="choix"
        class="h-15 w-full cursor-pointer appearance-none rounded-2xl border-2 border-trait bg-fond pr-12 pl-3.5 text-lg font-medium text-ellipsis text-encre"
        :class="UX_FOCUS"
      >
        <option
          v-for="{ valeur, libelle: nom } in options"
          :key="valeur"
          :value="valeur"
        >
          {{ nom }}
        </option>
      </select>
      <UxIcone
        nom="descendre"
        :taille="24"
        class="pointer-events-none absolute inset-y-0 right-3.5 my-auto text-touche-encre"
      />
    </div>
  </div>
</template>
