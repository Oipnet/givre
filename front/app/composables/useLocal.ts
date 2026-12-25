import type { LocalData } from '~/lib/local'
import { LocalStore } from '~/lib/local'

const data = shallowRef<LocalData>({ queue: [], notices: [], sentences: [], photos: [] })
const store = new LocalStore((shown) => {
  data.value = shown
})

/** Les données gardées par l'appareil. Les écrans passent par useItems(), useFreezers() et les autres. */
export function useLocal() {
  return { data, store }
}
