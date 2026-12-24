import type { Category } from '../../shared/types/category'
import type { NewItem } from '../../shared/types/item'
import { bestBefore, today } from './bestBefore'
import type { Suggestion } from './suggestions'
import { uuidv7 } from './uuid'

/** Un produit en cours d'ajout. Ses identifiants ne changent pas d'un essai à l'autre : rien n'est compté deux fois. */
export interface Draft {
  itemId: string
  entryId: string
  name: string
  category: Category
  compartmentId: string
  quantity: number
  /** En grammes, tel qu'il est écrit. */
  weight: string
  frozenOn: string
  /** Vide tant que la date conseillée convient. */
  manualBestBefore: string
}

export const ITEM_NAME_MAX_LENGTH = 120
export const MAX_QUANTITY = 99
const MAX_WEIGHT = 100_000

export function newDraft({ name, category, compartmentId = '' }: Suggestion, quantity = 1): Draft {
  return {
    itemId: uuidv7(),
    entryId: uuidv7(),
    name,
    category,
    compartmentId,
    quantity: Math.min(Math.max(1, Math.trunc(quantity) || 1), MAX_QUANTITY),
    weight: '',
    frozenOn: today(),
    manualBestBefore: '',
  }
}

/** Date limite à montrer, vide tant que la date de congélation manque. */
export function draftBestBefore({ category, frozenOn, manualBestBefore }: Draft): string {
  return manualBestBefore || (frozenOn && bestBefore({ category, frozenOn }))
}

/** Une erreur par champ, à corriger avant l'envoi. */
export function draftErrors(draft: Draft, now = today()): Partial<Record<keyof Draft, string>> {
  const errors: Partial<Record<keyof Draft, string>> = {}
  const weight = Number(draft.weight)

  if (!draft.name.trim()) errors.name = 'Donnez un nom au produit.'
  if (!draft.compartmentId) errors.compartmentId = 'Choisissez un tiroir.'
  if (draft.weight.trim() && !(Number.isInteger(weight) && weight >= 1 && weight <= MAX_WEIGHT)) errors.weight = 'Écrivez un nombre de grammes, comme 500.'
  if (!draft.frozenOn) errors.frozenOn = 'Indiquez la date de congélation.'
  else if (draft.frozenOn > now) errors.frozenOn = 'Cette date n’est pas encore passée.'
  else if (draft.frozenOn < '2000') errors.frozenOn = 'Vérifiez l’année.'
  else if (draft.manualBestBefore && draft.manualBestBefore < draft.frozenOn) errors.manualBestBefore = 'Cette date est avant la congélation.'

  return errors
}

export function toNewItem(draft: Draft): NewItem {
  return {
    id: draft.itemId,
    compartmentId: draft.compartmentId,
    name: draft.name.trim(),
    category: draft.category,
    frozenOn: draft.frozenOn,
    bestBefore: draftBestBefore(draft),
    bestBeforeManual: draft.manualBestBefore !== '',
    weight: draft.weight.trim() ? Number(draft.weight) : null,
  }
}
