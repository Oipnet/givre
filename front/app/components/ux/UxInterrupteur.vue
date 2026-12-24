<script setup lang="ts">
defineProps<{
  libelle: string
  aide?: string
  desactive?: boolean
}>()

const actif = defineModel<boolean>({ default: false })

const id = useId()
</script>

<template>
  <label class="flex min-h-17 cursor-pointer items-center gap-3 has-disabled:cursor-default">
    <span class="flex-1">
      <span
        :id="id"
        class="block text-lg font-semibold"
      >{{ libelle }}</span>
      <span
        v-if="aide"
        :id="`${id}-aide`"
        class="block text-discret"
      >{{ aide }}</span>
    </span>
    <input
      v-model="actif"
      type="checkbox"
      role="switch"
      :disabled="desactive"
      :aria-labelledby="id"
      :aria-describedby="aide ? `${id}-aide` : undefined"
      class="relative h-9.5 w-16 shrink-0 cursor-pointer appearance-none rounded-full bg-discret before:absolute before:top-1 before:left-1 before:size-7.5 before:rounded-full before:bg-fond checked:bg-action checked:before:translate-x-6.5 motion-safe:transition motion-safe:before:transition active:brightness-90 disabled:cursor-default disabled:bg-trait"
      :class="UX_FOCUS"
    >
  </label>
</template>
