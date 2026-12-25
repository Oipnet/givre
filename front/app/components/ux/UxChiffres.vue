<script setup lang="ts">
/** Quelques chiffres côte à côte. Le dernier ressort. */
defineProps<{ chiffres: readonly { valeur: number, libelle: string }[] }>()
</script>

<template>
  <dl class="flex gap-2.5">
    <div
      v-for="{ valeur, libelle } in chiffres"
      :key="libelle"
      class="flex min-w-0 flex-1 flex-col-reverse justify-end gap-1.5 rounded-2xl bg-tiroir p-3.5 text-encre last:bg-action last:text-action-encre"
    >
      <dt class="font-medium">
        {{ libelle }}
      </dt>
      <dd class="text-5xl leading-none font-bold tracking-tight">
        {{ valeur }}
      </dd>
    </div>
  </dl>
</template>
