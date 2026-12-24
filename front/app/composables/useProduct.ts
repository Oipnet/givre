import { lineItems, lineOf } from '~/lib/stock'
import { placeName } from '~/lib/suggestions'

/** Un produit dans son tiroir, à partir de l'identifiant d'un de ses lots. */
export function useProduct(itemId: () => string) {
  const { freezers, load } = useFreezers()
  const { items } = useItems()
  const { sync } = useSync()

  const item = computed(() => items.value?.find(({ id }) => id === itemId()))
  const line = computed(() => items.value && lineOf(items.value, itemId()))
  const lots = computed(() => line.value?.lots ?? [])
  /** Avec un seul lot, celui dont on montre les détails. À zéro, c'est l'article demandé. */
  const single = computed(() => lots.value.length > 1 ? undefined : lots.value[0] ?? item.value)
  const place = computed(() => placeName(freezers.value ?? [], item.value?.compartmentId))

  /** Le lot qui porte la photo du produit. Il peut être épuisé : la photo reste celle du produit. */
  const pictured = computed(() => lineItems(items.value ?? [], itemId()).find(({ photoId }) => photoId))
  const photo = computed(() => pictured.value && `/api/items/${pictured.value.id}/photo?v=${pictured.value.photoId}`)

  // Une photo ne part pas sans réseau. La première synchronisation envoie l'article s'il attend encore.
  async function savePhoto(file: File) {
    const body = await shrinkPhoto(file)
    await sync()
    await $fetch(`/api/items/${pictured.value?.id ?? itemId()}/photo`, { method: 'PUT', body })
    await sync()
  }

  async function removePhoto() {
    if (!pictured.value) return
    await $fetch(`/api/items/${pictured.value.id}/photo`, { method: 'DELETE' })
    await sync()
  }

  return { load, item, line, lots, single, place, photo, savePhoto, removePhoto }
}
