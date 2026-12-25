import { FetchError } from 'ofetch'
import type { ScannedProduct } from '~/lib/scan'
import { describeScan } from '~/lib/scan'

/** Pourquoi un code n'a pas donné de produit. */
export type LookupFailure = 'unknown' | 'offline' | 'unavailable'

/** Un peu plus que le serveur, qui attend lui-même Open Food Facts. */
const TIMEOUT = 7_000

/** Reconnaît un produit scanné : d'abord ceux du foyer, gardés sur l'appareil, puis Open Food Facts par le serveur. */
export function useBarcode() {
  const { items } = useItems()
  const { freezers } = useFreezers()

  const describe = (barcode: string, found?: Product) =>
    describeScan(barcode, { items: items.value ?? [], freezers: freezers.value ?? [] }, found)

  async function lookUp(barcode: string): Promise<ScannedProduct | LookupFailure> {
    const known = describe(barcode)
    if (known) return known
    try {
      const found = await $fetch<Product>(`/api/products/${barcode}`, { retry: 0, timeout: TIMEOUT })
      return describe(barcode, found) ?? 'unknown'
    }
    catch (error) {
      const status = error instanceof FetchError ? error.statusCode : undefined
      if (status === 404) return 'unknown'
      return status === undefined ? 'offline' : 'unavailable'
    }
  }

  return { lookUp }
}
