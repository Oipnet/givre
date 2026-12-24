<script setup lang="ts">
/** Un lien à envoyer : par les applis du téléphone, sinon par le presse-papiers, sinon à copier à la main. */
const { lien, message } = defineProps<{
  libelle: string
  lien: string
  /** Texte joint au lien dans l'appli choisie. Sans lui, le lien est seulement copié. */
  message?: string
  aide?: string
}>()

// En HTTP sur le réseau local, le navigateur ne propose ni l'un ni l'autre.
const partageable = message !== undefined && 'share' in navigator
const copiable = 'clipboard' in navigator

const champ = useTemplateRef('champ')
const etat = ref('')
const id = useId()

watch(() => lien, () => {
  etat.value = ''
})

async function envoyer() {
  try {
    if (partageable) {
      await navigator.share({ text: message, url: lien })
    }
    else {
      await navigator.clipboard.writeText(lien)
      etat.value = 'Lien copié.'
    }
  }
  catch (error) {
    // La personne a fermé la fenêtre de partage.
    if (error instanceof DOMException && error.name === 'AbortError') return
    champ.value?.select()
    etat.value = 'Copiez le lien ci-dessus.'
  }
}
</script>

<template>
  <div class="flex flex-col gap-2">
    <label
      :for="id"
      class="font-medium"
    >{{ libelle }}</label>
    <input
      :id="id"
      ref="champ"
      type="text"
      readonly
      :value="lien"
      :aria-describedby="aide ? `${id}-aide` : undefined"
      class="h-15 w-full rounded-2xl border-2 border-trait bg-fond px-4 text-encre"
      :class="UX_FOCUS"
      @focus="champ?.select()"
    >
    <p
      v-if="aide"
      :id="`${id}-aide`"
      class="text-discret"
    >
      {{ aide }}
    </p>
    <UxBouton
      v-if="partageable || copiable"
      icone="partager"
      @click="envoyer"
    >
      {{ partageable ? 'Envoyer le lien' : 'Copier le lien' }}
    </UxBouton>
    <p
      role="status"
      class="text-center font-medium"
    >
      {{ etat }}
    </p>
  </div>
</template>
