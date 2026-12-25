import { DEFAULT_FORMATS } from '~/lib/label-formats'
import { uuidv7 } from '~/lib/uuid'

/** Les formats d'étiquettes du foyer. Ils se règlent même sans réseau, comme un article. */
export function useLabelFormats() {
  const { data, store } = useLocal()
  const { load, syncSoon } = useSync()
  const formats = computed<LabelFormats>(() => ({
    ...DEFAULT_FORMATS,
    ...Object.fromEntries(data.value.labelFormats?.map(({ output, format }) => [output, format]) ?? []),
  }))
  const formatOf = (output: LabelOutput) => ({ output, format: formats.value[output] }) as LabelFormat

  async function save(format: LabelFormat) {
    // Les champs d'un écran sont réactifs : IndexedDB n'enregistre qu'un objet simple.
    await store.enqueue({ id: uuidv7(), at: new Date().toISOString(), kind: 'labelFormat.update', ...format, format: { ...format.format } } as Change)
    syncSoon()
  }

  return { formats, formatOf, load, save }
}
