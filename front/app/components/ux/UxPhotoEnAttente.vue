<script setup lang="ts">
import type { SavedPhoto } from '~/lib/photo'

/** Une photo gardée par l'appareil : elle attend le réseau, puis ses produits sont à vérifier. */
const { photo } = defineProps<{ photo: SavedPhoto }>()

const emit = defineEmits<{ ouvrir: [], supprimer: [] }>()

// L'image d'une photo gardée ne change pas : la suivre la ferait clignoter à chaque relecture de l'appareil.
const { image } = photo
const source = usePhotoUrl(() => image)

const etat = computed(() => {
  if (!photo.products) return { titre: 'Photo en attente', detail: 'Lue au retour du réseau. Elle reste sur ce téléphone.' }
  if (!photo.products.length) return { titre: 'Photo non reconnue', detail: 'Reprenez-la, ou écrivez ses produits.', action: 'Voir' }
  return { titre: 'Photo à vérifier', detail: 'Les produits sont prêts à vérifier.', action: 'Vérifier' }
})
</script>

<template>
  <section class="flex flex-col gap-2.5 rounded-[1.25rem] border-2 border-trait p-3 text-encre">
    <div class="flex items-center gap-3.5">
      <img
        :src="source"
        alt="Votre photo"
        class="size-19 shrink-0 rounded-2xl bg-tiroir object-cover"
      >
      <div class="min-w-0 flex-1">
        <h2 class="text-lg leading-tight font-semibold">
          {{ etat.titre }}
        </h2>
        <p class="mt-1 text-discret">
          {{ etat.detail }}
        </p>
      </div>
    </div>
    <UxPile :sens="etat.action ? 'grille' : 'colonne'">
      <UxBouton
        variante="discret"
        @click="emit('supprimer')"
      >
        Supprimer
      </UxBouton>
      <UxBouton
        v-if="etat.action"
        @click="emit('ouvrir')"
      >
        {{ etat.action }}
      </UxBouton>
    </UxPile>
  </section>
</template>
