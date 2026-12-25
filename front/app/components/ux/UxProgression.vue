<script setup lang="ts">
/** Avancement d'une suite de questions : un trait par question, et « 2 sur 5 ». */
defineProps<{
  /** La question affichée, à partir de 1. */
  etape: number
  total: number
}>()
</script>

<template>
  <div class="flex flex-col gap-4.5 px-1">
    <div
      aria-hidden="true"
      class="flex gap-1.5"
    >
      <span
        v-for="index in total"
        :key="index"
        class="h-2 flex-1 rounded-full"
        :class="index < etape ? 'bg-action' : index === etape ? 'bg-encre' : 'bg-poignee'"
      />
    </div>
    <p class="text-discret">
      {{ etape }} sur {{ total }}
    </p>
  </div>
</template>
