import { FetchError } from 'ofetch'
import type { Draft } from '~/lib/draft'
import type { SavedPhoto } from '~/lib/photo'
import { countUnits, products } from '~/lib/photo'

/** Pourquoi une photo n'a pas donné de produits. */
export type PhotoFailure = 'offline' | 'unreadable' | 'limited' | 'unavailable'

/** Un peu plus que le serveur, qui attend lui-même Claude. */
const TIMEOUT = 45_000
/** Après une panne, les photos gardées ne repartent pas à chaque synchronisation : elles pèsent lourd. */
const PAUSE = 5 * 60_000

let reading = false
let pausedUntil = 0

/** Les photos de courses ou d'un tiroir : leur lecture par le serveur, leur garde sans réseau, et le rangement de leurs produits. */
export function usePhotos() {
  const { data, store } = useLocal()
  const { settle: save, moveAll } = useItems()
  const { offer } = useUndo()
  const chosenFreezer = useState('chosen-freezer', () => '')
  const photos = computed(() => data.value.photos)

  async function read(image: ArrayBuffer): Promise<SeenProduct[] | PhotoFailure> {
    try {
      const { products } = await $fetch<PhotoReading>(`/api/households/${data.value.household?.id}/photo-readings`, {
        method: 'POST',
        body: new Blob([image], { type: 'image/jpeg' }),
        retry: 0,
        timeout: TIMEOUT,
      })
      return products
    }
    catch (error) {
      const status = error instanceof FetchError ? error.statusCode : undefined
      if (status === undefined) return 'offline'
      if (status === 413 || status === 422) return 'unreadable'
      return status === 429 ? 'limited' : 'unavailable'
    }
  }

  /** Lit les photos gardées, quand le réseau est là. Une panne les laisse en attente. */
  async function readKept() {
    if (reading || Date.now() < pausedUntil) return
    reading = true
    try {
      for (const photo of data.value.photos) {
        if (photo.products) continue
        const answer = await read(photo.image)
        if (Array.isArray(answer)) await store.answerPhoto(photo.id, answer)
        else if (answer === 'unreadable') await store.answerPhoto(photo.id, [])
        else {
          if (answer !== 'offline') pausedUntil = Date.now() + PAUSE
          return
        }
      }
    }
    finally {
      reading = false
    }
  }

  /** Retire une photo gardée. « Annuler » la remet. */
  async function forget(photo: SavedPhoto) {
    await store.removePhoto(photo.id)
    offer('Photo supprimée', () => store.keepPhoto(photo))
  }

  /** Range tout ce qui a été vérifié. « Annuler » défait l'ensemble. */
  async function putAway(drafts: Draft[]) {
    const bought = await save(drafts)
    const freezer = data.value.freezers?.find(({ compartments }) => compartments.some(({ id }) => id === drafts[0]?.compartmentId))
    if (freezer) chosenFreezer.value = freezer.id
    const total = countUnits(drafts)
    offer(`${products(total)} rangé${total > 1 ? 's' : ''}, photo effacée`, () =>
      moveAll('correction', drafts.map(({ itemId, quantity }) => ({ itemId, quantity: -quantity })), bought))
  }

  return { photos, read, readKept, keep: store.keepPhoto.bind(store), remove: store.removePhoto.bind(store), forget, putAway }
}

/** L'adresse d'une image gardée en mémoire, pour l'afficher, libérée avec le composant. */
export function usePhotoUrl(image: () => ArrayBuffer | undefined) {
  const url = ref('')
  const release = () => url.value && URL.revokeObjectURL(url.value)
  watch(image, (shown) => {
    release()
    url.value = shown ? URL.createObjectURL(new Blob([shown], { type: 'image/jpeg' })) : ''
  }, { immediate: true })
  onUnmounted(release)
  return url
}
