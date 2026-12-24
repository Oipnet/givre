<script setup lang="ts">
import type { HistoryDay } from '~/lib/history'

/** Qui a ajouté ou sorti quoi, jour par jour. */
defineProps<{ jours: readonly HistoryDay[] }>()
</script>

<template>
  <div class="flex flex-col gap-3.5 text-encre">
    <section
      v-for="{ titre, lignes } in jours"
      :key="titre"
    >
      <h2 class="mb-1.5 text-xl font-semibold">
        {{ titre }}
      </h2>
      <ul>
        <li
          v-for="ligne in lignes"
          :key="ligne.id"
          class="flex min-h-18 items-center gap-3.5"
        >
          <span
            class="flex h-12 min-w-14 shrink-0 items-center justify-center rounded-2xl px-2 text-xl font-semibold"
            :class="ligne.entree ? 'bg-action text-action-encre' : 'bg-tiroir text-touche-encre'"
          >{{ ligne.quantite }}</span>
          <span class="min-w-0 flex-1 wrap-break-word">
            <span class="block text-lg leading-tight font-semibold">{{ ligne.nom }}</span>
            <span class="mt-0.5 block text-discret">{{ ligne.detail }}</span>
          </span>
          <span class="shrink-0 text-discret">{{ ligne.heure }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
