<script setup lang="ts">
/** Ce que la caméra regarde : un code-barres, ou des produits à reconnaître. Sur l'en-tête sombre de la caméra. */
defineProps<{ actif: 'code' | 'photo' }>()

const MODES = [
  { id: 'code', nom: 'Code-barres', vers: '/scanner' },
  { id: 'photo', nom: 'Photo', vers: '/photo' },
] as const
</script>

<template>
  <nav
    aria-label="Que voulez-vous montrer ?"
    class="flex min-w-0 flex-1 rounded-2xl bg-entete-encre/20 p-0.5"
  >
    <NuxtLink
      v-for="{ id, nom, vers } in MODES"
      :key="id"
      :to="vers"
      replace
      :aria-current="id === actif ? 'page' : undefined"
      class="flex min-h-13 flex-1 items-center justify-center rounded-[0.875rem] px-2 font-semibold"
      :class="[id === actif && 'bg-entete-encre text-camera', UX_APPUI, UX_FOCUS_ENTETE]"
    >
      {{ nom }}
    </NuxtLink>
  </nav>
</template>
