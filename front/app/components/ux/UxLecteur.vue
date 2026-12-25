<script setup lang="ts">
/**
 * La caméra en plein écran, qui cherche un code. Elle remplace UxEcran.
 * L'emplacement par défaut est une feuille en bas, sous le pouce : ce qui a été lu, ou une autre façon de faire.
 *
 * Si la caméra est refusée ou absente, la page dit pourquoi et propose de photographier le code.
 */
const { formats = ['ean_13', 'ean_8', 'upc_a'], accepte = () => true, pause } = defineProps<{
  titre: string
  /** Aide sous le viseur. */
  consigne?: string
  formats?: CodeFormat[]
  /** Dit si un code est utile. La caméra continue de chercher après les autres, sans rien signaler. */
  accepte?: (code: ReadCode) => boolean
  /** La caméra reste ouverte, sans rien lire : un code vient d'être lu. */
  pause?: boolean
}>()

const emit = defineEmits<{ lu: [code: ReadCode], fermer: [] }>()

/** Entre deux lectures, le téléphone garde du temps pour l'affichage. */
const INTERVALLE = 120

const PANNES = {
  refusee: 'Givre n’a pas accès à la caméra. Autorisez-la pour ce site dans les réglages du navigateur, puis réessayez.',
  adresse: 'La caméra en direct ne marche qu’à une adresse sécurisée, en https.',
  absente: 'La caméra ne s’ouvre pas. Une autre appli l’utilise peut-être.',
  lecteur: 'Le lecteur de codes ne s’est pas chargé. Vérifiez le réseau, puis réessayez.',
} as const

const video = useTemplateRef('video')
const champ = useTemplateRef('champ')
const panne = ref<keyof typeof PANNES>()
const illisible = ref(false)

let lecteur: Promise<CodeReader> | undefined
let flux: MediaStream | undefined
/** Change à chaque ouverture ou fermeture : une boucle ou une demande plus ancienne s'arrête. */
let session = 0

async function lire(image: HTMLVideoElement | ImageBitmap) {
  lecteur ??= createCodeReader(formats)
  try {
    return (await (await lecteur)(image)).find(accepte)
  }
  catch (erreur) {
    // Pour qu'un nouvel essai le charge de nouveau.
    lecteur = undefined
    throw erreur
  }
}

async function ouvrir() {
  fermer()
  const courante = session
  panne.value = undefined
  if (!navigator.mediaDevices) {
    panne.value = window.isSecureContext ? 'absente' : 'adresse'
    return
  }
  try {
    const nouveau = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
    })
    if (courante !== session) return nouveau.getTracks().forEach(piste => piste.stop())
    flux = nouveau
    video.value!.srcObject = nouveau
    await video.value!.play()
    await chercher(courante)
  }
  catch (erreur) {
    if (courante !== session) return
    fermer()
    // Une panne de caméra est toujours une DOMException.
    if (!(erreur instanceof DOMException)) panne.value = 'lecteur'
    else panne.value = erreur.name === 'NotAllowedError' ? 'refusee' : 'absente'
  }
}

function fermer() {
  session++
  flux?.getTracks().forEach(piste => piste.stop())
  flux = undefined
}

async function chercher(courante: number) {
  while (courante === session) {
    if (!pause) {
      const code = await lire(video.value!)
      // La feuille a pu s'ouvrir, ou la page se fermer, pendant la lecture.
      if (code && courante === session && !pause) signaler(code)
    }
    await new Promise(suite => setTimeout(suite, INTERVALLE))
  }
}

function signaler(code: ReadCode) {
  illisible.value = false
  navigator.vibrate?.(60)
  emit('lu', code)
}

async function lirePhoto() {
  const fichier = champ.value?.files?.[0]
  champ.value!.value = ''
  if (!fichier) return
  illisible.value = false
  try {
    const image = await createImageBitmap(fichier)
    const code = await lire(image)
    image.close()
    if (code) return signaler(code)
  }
  catch {
    // Même réponse que pour une photo sans code : en prendre une autre.
  }
  illisible.value = true
}

/** Un téléphone coupe la caméra d'une appli cachée, et l'image reste figée au retour. */
function suivreAffichage() {
  if (document.hidden) fermer()
  else if (!flux) void ouvrir()
}

onMounted(() => {
  document.addEventListener('visibilitychange', suivreAffichage)
  void ouvrir()
})
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', suivreAffichage)
  fermer()
})
</script>

<template>
  <main class="relative flex min-h-dvh flex-col bg-camera font-sans text-entete-encre">
    <video
      v-show="!panne"
      ref="video"
      muted
      playsinline
      aria-hidden="true"
      class="absolute inset-0 size-full object-cover"
    />
    <header class="relative flex items-center gap-2 bg-camera/70 pt-[max(0.75rem,env(safe-area-inset-top))] pr-3 pb-3 pl-5">
      <h1 class="flex-1 text-xl font-semibold">
        {{ titre }}
      </h1>
      <UxBoutonIcone
        icone="fermer"
        libelle="Fermer la caméra"
        variante="entete"
        @click="emit('fermer')"
      />
    </header>

    <div
      v-if="panne"
      class="relative flex flex-1 flex-col justify-center gap-5 px-5 py-6 lg:mx-auto lg:w-full lg:max-w-lg"
    >
      <p
        role="alert"
        class="text-lg font-medium"
      >
        {{ PANNES[panne] }}
      </p>
      <input
        ref="champ"
        type="file"
        accept="image/*"
        capture="environment"
        class="hidden"
        aria-label="Photo du code-barres"
        @change="lirePhoto"
      >
      <UxBouton
        icone="photo"
        @click="champ?.click()"
      >
        Photographier le code
      </UxBouton>
      <UxBouton
        v-if="panne !== 'adresse'"
        variante="secondaire"
        @click="ouvrir"
      >
        Réessayer la caméra
      </UxBouton>
      <p
        role="status"
        class="font-medium"
      >
        {{ illisible ? 'Aucun code lisible sur cette photo. Approchez-vous, bien en face.' : '' }}
      </p>
    </div>
    <div
      v-else
      class="relative flex flex-1 flex-col items-center justify-center gap-4 px-5 py-6"
    >
      <svg
        v-if="!pause"
        aria-hidden="true"
        viewBox="0 0 230 150"
        class="w-full max-w-xs"
        fill="none"
        stroke="currentColor"
        stroke-width="6"
        stroke-linecap="round"
      >
        <path d="M4 40V12a8 8 0 0 1 8-8h28M190 4h28a8 8 0 0 1 8 8v28M226 110v28a8 8 0 0 1-8 8h-28M40 146H12a8 8 0 0 1-8-8v-28" />
      </svg>
      <p
        v-if="consigne && !pause"
        class="rounded-xl bg-camera/70 px-4 py-2 text-center text-lg font-medium"
      >
        {{ consigne }}
      </p>
    </div>

    <section
      v-if="$slots.default"
      aria-live="polite"
      class="relative flex flex-col gap-3.5 rounded-t-3xl bg-fond px-4 pt-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-encre lg:mx-auto lg:mb-8 lg:w-full lg:max-w-lg lg:rounded-3xl"
    >
      <slot />
    </section>
  </main>
</template>
