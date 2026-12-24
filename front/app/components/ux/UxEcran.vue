<script setup lang="ts">
/**
 * Cadre d'un écran. Emplacements :
 * - `entete` : un UxEntete ;
 * - `message` : un UxAnnulation, affiché au-dessus du pied. Il décide lui-même quand il reçoit les appuis ;
 * - `pied` : l'action principale ou un UxBarreAction, toujours visible en bas.
 */
defineSlots<{
  default: () => unknown
  entete?: () => unknown
  message?: () => unknown
  pied?: () => unknown
}>()
</script>

<template>
  <div class="mx-auto flex min-h-dvh max-w-md flex-col bg-fond font-sans text-encre">
    <slot name="entete" />
    <main
      class="flex flex-1 flex-col gap-3.5 px-4 pb-6"
      :class="$slots.entete ? 'pt-1' : 'pt-[max(1.5rem,env(safe-area-inset-top))]'"
    >
      <slot />
    </main>
    <div class="sticky bottom-0 z-10">
      <div class="pointer-events-none absolute inset-x-3 bottom-full mb-2">
        <slot name="message" />
      </div>
      <div
        v-if="$slots.pied"
        class="border-t border-trait bg-fond px-3.5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
      >
        <slot name="pied" />
      </div>
    </div>
  </div>
</template>
