<script setup lang="ts">
/** Une recette proposée par une IA : ce qu'il faut en plus, les étapes, et l'avertissement qui va avec. */
defineProps<{
  extras: readonly string[]
  etapes: readonly string[]
}>()
</script>

<template>
  <div class="flex flex-col gap-5">
    <section v-if="extras.length">
      <h2 class="text-xl font-semibold">
        Il faut aussi
      </h2>
      <p class="mt-1.5 text-lg wrap-break-word">
        {{ extras.join(', ') }}
      </p>
    </section>
    <section>
      <h2 class="text-xl font-semibold">
        Préparation
      </h2>
      <ol class="mt-2 flex list-decimal flex-col gap-2.5 pl-6 text-lg">
        <li
          v-for="(etape, index) in etapes"
          :key="index"
          class="pl-1 wrap-break-word"
        >
          {{ etape }}
        </li>
      </ol>
    </section>
    <p class="text-discret">
      Recette proposée par une IA. Vérifiez les cuissons et les allergies.
    </p>
  </div>
</template>
