<script setup lang="ts">
/** Groupe de champs. Émet `valider` avec la touche Entrée ou un UxBouton de type `submit`. */
const emit = defineEmits<{ valider: [] }>()
</script>

<template>
  <form
    class="flex flex-col gap-5"
    novalidate
    @submit.prevent="emit('valider')"
  >
    <slot />
  </form>
</template>
