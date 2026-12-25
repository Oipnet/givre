<script setup lang="ts">
/** La liste de courses du foyer. `?ranger` montre où va ce qui est dans le panier. */
definePageMeta({ middleware: 'household' })

const route = useRoute()
</script>

<template>
  <UxEcranCourses
    :ranger="route.query.ranger !== undefined"
    @choisir="ranger => navigateTo({ query: ranger ? { ranger: null } : {} }, { replace: !ranger })"
    @fini="navigateTo('/', { replace: true })"
  />
</template>
