<script setup lang="ts">
/** Étapes à suivre dans l'ordre, chacune avec l'icône à chercher à l'écran. */
defineProps<{ etapes: { icone: NomIcone, titre: string, detail?: string }[] }>()
</script>

<template>
  <ol class="flex flex-col gap-3 px-1">
    <li
      v-for="etape in etapes"
      :key="etape.titre"
      class="flex min-h-19 items-center gap-4"
    >
      <span class="flex size-15 shrink-0 items-center justify-center rounded-2xl bg-tiroir text-touche-encre">
        <UxIcone
          :nom="etape.icone"
          :taille="30"
        />
      </span>
      <p class="min-w-0">
        <span class="block text-lg font-semibold">{{ etape.titre }}</span>
        <span
          v-if="etape.detail"
          class="block text-discret"
        >{{ etape.detail }}</span>
      </p>
    </li>
  </ol>
</template>
