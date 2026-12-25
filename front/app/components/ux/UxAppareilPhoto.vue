<script setup lang="ts">
/**
 * La caméra en plein écran, pour photographier des produits. Elle remplace UxEcran.
 * Une image du téléphone convient aussi : c'est tout ce qui reste si la caméra est refusée ou absente.
 */
defineProps<{
  consigne: string
  note?: string
  /** À la place du choix entre code-barres et photo, qui quitterait l'écran. */
  titre?: string
  erreur?: string
  desactive?: boolean
}>()

const emit = defineEmits<{ photo: [image: Blob], fermer: [] }>()

const video = useTemplateRef('video')
const champ = useTemplateRef('champ')
const { failure: panne, ready: prete, open: ouvrir } = useCamera(video, { width: 1920, height: 1440 })

async function declencher() {
  if (video.value) emit('photo', await grabPhoto(video.value))
}

function choisir() {
  const fichier = champ.value?.files?.[0]
  // Vidé, le champ accepte de nouveau le même fichier après un échec.
  champ.value!.value = ''
  if (fichier) emit('photo', fichier)
}
</script>

<template>
  <main class="flex h-dvh flex-col bg-camera font-sans text-entete-encre">
    <header
      class="flex items-center gap-2 pt-[max(0.75rem,env(safe-area-inset-top))] pr-3 pb-3"
      :class="titre ? 'pl-5' : 'pl-3'"
    >
      <h1
        class="text-xl font-semibold"
        :class="titre ? 'flex-1' : 'sr-only'"
      >
        {{ titre ?? 'Ajouter par photo' }}
      </h1>
      <UxModesCamera
        v-if="!titre"
        actif="photo"
      />
      <UxBoutonIcone
        icone="fermer"
        libelle="Fermer la caméra"
        variante="entete"
        @click="emit('fermer')"
      />
    </header>
    <input
      ref="champ"
      type="file"
      accept="image/*"
      class="hidden"
      aria-label="Image à lire"
      @change="choisir"
    >

    <!-- L'image entière, sans la rogner : ce qui se voit est ce qui sera lu. -->
    <video
      v-show="!panne"
      ref="video"
      muted
      playsinline
      aria-hidden="true"
      class="min-h-0 w-full flex-1 object-contain"
    />
    <div
      v-if="panne"
      class="flex flex-1 flex-col justify-center gap-5 px-5 py-6 lg:mx-auto lg:w-full lg:max-w-lg"
    >
      <p
        role="alert"
        class="text-lg font-medium"
      >
        {{ CAMERA_FAILURES[panne] }}
      </p>
      <UxBouton
        icone="image"
        :desactive="desactive"
        @click="champ?.click()"
      >
        Choisir une image du téléphone
      </UxBouton>
      <UxBouton
        v-if="panne !== 'adresse'"
        variante="secondaire"
        @click="ouvrir"
      >
        Réessayer la caméra
      </UxBouton>
    </div>

    <div class="flex flex-col gap-4 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-center lg:mx-auto lg:w-full lg:max-w-lg">
      <p
        v-if="erreur"
        role="alert"
        class="text-lg font-medium"
      >
        {{ erreur }}
      </p>
      <p
        v-else
        class="text-lg font-medium text-balance"
      >
        {{ consigne }}
      </p>
      <div
        v-if="!panne"
        class="grid grid-cols-3 items-center"
      >
        <button
          type="button"
          aria-label="Choisir une image du téléphone"
          class="flex size-16 items-center justify-center rounded-2xl bg-entete-encre/20"
          :class="[UX_APPUI, UX_FOCUS_ENTETE]"
          :disabled="desactive"
          @click="champ?.click()"
        >
          <UxIcone
            nom="image"
            :taille="32"
          />
        </button>
        <button
          type="button"
          aria-label="Prendre la photo"
          class="mx-auto flex size-22 items-center justify-center rounded-full border-5 border-entete-encre disabled:opacity-50"
          :class="[UX_APPUI, UX_FOCUS_ENTETE]"
          :disabled="desactive || !prete"
          @click="declencher"
        >
          <span class="size-17 rounded-full bg-entete-encre" />
        </button>
      </div>
      <p
        v-if="note"
        class="opacity-80"
      >
        {{ note }}
      </p>
    </div>
  </main>
</template>
