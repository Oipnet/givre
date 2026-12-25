import { FetchError } from 'ofetch'
import type { SavedSentence } from '~/lib/dictation'
import { describeSettled } from '~/lib/dictation'
import type { Draft } from '~/lib/draft'

/** Pourquoi une phrase n'a pas donné de produits. */
export type DictationFailure = 'offline' | 'unreadable' | 'limited' | 'unavailable'

/** Un peu plus que le serveur, qui attend lui-même Claude. */
const TIMEOUT = 25_000

let reading = false

/** Les phrases dictées : leur analyse par le serveur, leur garde sans réseau, et ce qu'elles rangent ou sortent. */
export function useDictation() {
  const { data, store } = useLocal()
  const { settle: save, moveAll } = useItems()
  const { offer } = useUndo()
  const chosenFreezer = useState('chosen-freezer', () => '')
  const sentences = computed(() => data.value.sentences)

  async function understand(text: string): Promise<DictatedProduct[] | DictationFailure> {
    try {
      const { products } = await $fetch<Dictation>(`/api/households/${data.value.household?.id}/dictations`, { method: 'POST', body: { text }, retry: 0, timeout: TIMEOUT })
      return products
    }
    catch (error) {
      const status = error instanceof FetchError ? error.statusCode : undefined
      if (status === undefined) return 'offline'
      if (status === 422) return 'unreadable'
      return status === 429 ? 'limited' : 'unavailable'
    }
  }

  /** Analyse les phrases gardées, quand le réseau est là. Une panne les laisse en attente. */
  async function readKept() {
    if (reading) return
    reading = true
    try {
      for (const sentence of data.value.sentences) {
        if (sentence.products || sentence.failed) continue
        const answer = await understand(sentence.text)
        if (Array.isArray(answer)) await store.answerSentence(sentence, { products: answer })
        else if (answer === 'unreadable') await store.answerSentence(sentence, { failed: true })
        else return
      }
    }
    finally {
      reading = false
    }
  }

  /** Retire une phrase gardée. « Annuler » la remet. */
  async function forget(sentence: SavedSentence) {
    await store.removeSentence(sentence.id)
    offer('Phrase supprimée', () => store.restoreSentence(sentence))
  }

  /** Range et sort tout ce qui a été vérifié. « Annuler » défait l'ensemble. */
  async function settle(drafts: Draft[], exits: { name: string, plan: { itemId: string, quantity: number }[] }[]) {
    const moves = exits.flatMap(({ plan }) => plan)
    const bought = await save(drafts, moves)

    const freezer = data.value.freezers?.find(({ compartments }) => compartments.some(({ id }) => id === drafts[0]?.compartmentId))
    if (freezer) chosenFreezer.value = freezer.id
    const taken = exits.map(({ name, plan }) => ({ name, quantity: plan.reduce((total, { quantity }) => total + quantity, 0) }))
    offer(describeSettled(drafts.map(({ name, quantity }) => ({ name: name.trim(), quantity })), taken), () => moveAll('correction', [
      ...drafts.map(({ itemId, quantity }) => ({ itemId, quantity: -quantity })),
      ...moves,
    ], bought))
  }

  return { sentences, understand, readKept, keep: store.keepSentence.bind(store), remove: store.removeSentence.bind(store), forget, settle }
}
