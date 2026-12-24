<script setup lang="ts">
/**
 * Photo facultative. Sans `source`, un bouton propose d'en ajouter une : le téléphone ouvre l'appareil photo ou ses images.
 * Il faut toucher « Retirer » deux fois.
 */
const { source } = defineProps<{
  source?: string
  /** Ce que montre la photo, pour les lecteurs d'écran. */
  description: string
  desactive?: boolean
}>()

const emit = defineEmits<{ choisir: [fichier: File], retirer: [] }>()

const champ = useTemplateRef('champ')
const demande = ref(false)
/** Sans réseau, seules les photos déjà vues sur cet appareil s'affichent. */
const absente = ref(false)
watch(() => source, () => {
  absente.value = false
})

function lire() {
  const fichier = champ.value?.files?.[0]
  // Vidé, le champ accepte de nouveau le même fichier après un échec.
  if (fichier) emit('choisir', fichier)
  champ.value!.value = ''
}

function retirer() {
  if (demande.value) emit('retirer')
  demande.value = !demande.value
}
</script>

<template>
  <div class="flex flex-col gap-1.5">
    <input
      ref="champ"
      type="file"
      accept="image/*"
      class="hidden"
      aria-label="Choisir une photo"
      @change="lire"
    >
    <template v-if="source">
      <p
        v-if="absente"
        class="rounded-2xl bg-tiroir p-4 text-discret"
      >
        La photo s’affichera au retour du réseau.
      </p>
      <img
        v-else
        :src="source"
        :alt="description"
        class="max-h-96 w-full rounded-2xl bg-tiroir object-cover"
        @error="absente = true"
      >
      <div class="grid grid-cols-2 gap-1.5">
        <UxBouton
          variante="discret"
          :desactive="desactive"
          @click="demande ? demande = false : champ?.click()"
        >
          {{ demande ? 'Garder' : 'Changer la photo' }}
        </UxBouton>
        <UxBouton
          :variante="demande ? 'principal' : 'discret'"
          :desactive="desactive"
          @click="retirer"
        >
          {{ demande ? 'Retirer' : 'Retirer la photo' }}
        </UxBouton>
      </div>
    </template>
    <UxBouton
      v-else
      variante="secondaire"
      icone="photo"
      :desactive="desactive"
      @click="champ?.click()"
    >
      Ajouter une photo
    </UxBouton>
  </div>
</template>
