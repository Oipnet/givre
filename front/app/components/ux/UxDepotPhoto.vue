<script setup lang="ts">
/** Déposer une image depuis l'ordinateur, ou la choisir. */
defineProps<{ desactive?: boolean }>()

const emit = defineEmits<{ photo: [image: Blob] }>()

const champ = useTemplateRef('champ')
const survol = ref(false)

function choisir() {
  const fichier = champ.value?.files?.[0]
  // Vidé, le champ accepte de nouveau le même fichier après un échec.
  champ.value!.value = ''
  if (fichier) emit('photo', fichier)
}

function deposer(event: DragEvent) {
  survol.value = false
  const fichier = event.dataTransfer?.files[0]
  if (fichier) emit('photo', fichier)
}
</script>

<template>
  <div
    class="flex flex-col items-center gap-3.5 rounded-3xl border-3 border-dashed border-action px-5 py-10 text-center text-action"
    :class="survol && 'bg-tiroir'"
    @dragover.prevent="survol = true"
    @dragleave="survol = false"
    @drop.prevent="deposer"
  >
    <UxIcone
      nom="photo"
      :taille="64"
    />
    <p class="text-xl font-semibold text-encre">
      Déposez une photo ici
    </p>
    <input
      ref="champ"
      type="file"
      accept="image/*"
      class="hidden"
      aria-label="Image à lire"
      @change="choisir"
    >
    <UxBouton
      :desactive="desactive"
      @click="champ?.click()"
    >
      Choisir une image
    </UxBouton>
  </div>
</template>
