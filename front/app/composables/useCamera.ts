/**
 * Pourquoi la caméra ne montre rien :
 * - `refusee` : l'accès est refusé ;
 * - `adresse` : l'adresse n'est pas en https ;
 * - `absente` : elle ne s'ouvre pas ;
 * - `lecteur` : ce qui devait lire l'image a échoué.
 */
export type CameraFailure = 'refusee' | 'adresse' | 'absente' | 'lecteur'

export const CAMERA_FAILURES: Record<CameraFailure, string> = {
  refusee: 'Givre n’a pas accès à la caméra. Autorisez-la pour ce site dans les réglages du navigateur, puis réessayez.',
  adresse: 'La caméra en direct ne marche qu’à une adresse sécurisée, en https.',
  absente: 'La caméra ne s’ouvre pas. Une autre appli l’utilise peut-être.',
  lecteur: 'Le lecteur de codes ne s’est pas chargé. Vérifiez le réseau, puis réessayez.',
}

/**
 * Montre la caméra arrière dans une balise <video>, tant que le composant est à l'écran.
 * `watchImage` travaille ensuite sur l'image, jusqu'à ce que `isOpen` rende faux.
 */
export function useCamera(
  video: Readonly<Ref<HTMLVideoElement | null>>,
  size: { width: number, height: number },
  watchImage: (isOpen: () => boolean) => Promise<void> = async () => {},
) {
  const failure = ref<CameraFailure>()
  /** Vrai une fois l'image visible. */
  const ready = ref(false)
  let stream: MediaStream | undefined
  /** Change à chaque ouverture ou fermeture : une boucle ou une demande plus ancienne s'arrête. */
  let session = 0

  async function open() {
    close()
    const current = session
    failure.value = undefined
    if (!navigator.mediaDevices) {
      failure.value = window.isSecureContext ? 'absente' : 'adresse'
      return
    }
    try {
      const opened = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: size.width }, height: { ideal: size.height } },
      })
      if (current !== session) return opened.getTracks().forEach(track => track.stop())
      stream = opened
      video.value!.srcObject = opened
      await video.value!.play()
      ready.value = true
      await watchImage(() => current === session)
    }
    catch (error) {
      if (current !== session) return
      close()
      // Une panne de caméra est toujours une DOMException.
      if (!(error instanceof DOMException)) failure.value = 'lecteur'
      else failure.value = error.name === 'NotAllowedError' ? 'refusee' : 'absente'
    }
  }

  function close() {
    session++
    ready.value = false
    stream?.getTracks().forEach(track => track.stop())
    stream = undefined
  }

  /** Un téléphone coupe la caméra d'une appli cachée, et l'image reste figée au retour. */
  function followVisibility() {
    if (document.hidden) close()
    else if (!stream) void open()
  }

  onMounted(() => {
    document.addEventListener('visibilitychange', followVisibility)
    void open()
  })
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', followVisibility)
    close()
  })

  return { failure, ready, open }
}
