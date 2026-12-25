<script setup lang="ts">
/** Un dessin à gauche, ce qu'il montre à droite. `alerte` remplace la note. */
defineProps<{
  titre: string
  note: string
  alerte?: string
}>()
</script>

<template>
  <div class="flex items-center gap-4 rounded-[1.25rem] bg-tiroir p-4 text-encre">
    <div class="w-32 shrink-0 lg:w-48">
      <slot />
    </div>
    <div class="min-w-0 flex-1">
      <p class="text-3xl leading-tight font-bold wrap-break-word">
        {{ titre }}
      </p>
      <p
        class="mt-2"
        :class="alerte && 'font-medium text-depasse'"
        :role="alerte ? 'alert' : undefined"
      >
        {{ alerte || note }}
      </p>
    </div>
  </div>
</template>
