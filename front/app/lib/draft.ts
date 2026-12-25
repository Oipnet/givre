import type { Category } from '../../shared/types/category'
import type { Item, NewItem } from '../../shared/types/item'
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
  /** Vide pour un produit qui n'a pas été scanné. */
  barcode: string
}

export const ITEM_NAME_MAX_LENGTH = 120
export const MAX_QUANTITY = 99
const MAX_WEIGHT = 100_000

export function newDraft({ name, category, compartmentId = '', weight, barcode = '' }: Suggestion, quantity = 1): Draft {
  return {
    itemId: uuidv7(),
    entryId: uuidv7(),
    name,
    category,
    compartmentId,
    quantity: Math.min(Math.max(1, Math.trunc(quantity) || 1), MAX_QUANTITY),
    weight: weight?.toString() ?? '',
    frozenOn: today(),
    manualBestBefore: '',
    barcode,
  }
}

/** Un article déjà rangé, à modifier. */
export function draftOf(item: Item): Draft {
  return {
    itemId: item.id,
    entryId: uuidv7(),
    name: item.name,
    category: item.category,
    compartmentId: item.compartmentId,
    quantity: item.quantity,
    weight: item.weight?.toString() ?? '',
    frozenOn: item.frozenOn,
    manualBestBefore: item.bestBeforeManual ? item.bestBefore : '',
    barcode: item.barcode ?? '',
  }
}

/** Date limite à montrer, vide tant que la date de congélation manque. */
export function draftBestBefore({ category, frozenOn, manualBestBefore }: Draft): string {
  return manualBestBefore || (frozenOn && bestBefore({ category, frozenOn }))
}

/** Une erreur par champ. */
export type DraftErrors = Partial<Record<keyof Draft, string>>

/** Les erreurs à corriger avant l'envoi. */
export function draftErrors(draft: Draft, now = today()): DraftErrors {
  const errors: DraftErrors = {}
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
    barcode: draft.barcode || null,
  }
}

/** Ce qui a changé dans l'article, sans sa quantité. Le reste n'est pas envoyé : un autre membre a pu le modifier entre-temps. */
export function draftChanges(draft: Draft, item: Item): Partial<NewItem> {
  // `barcode` manque aux articles gardés par une ancienne version de l'appli.
  return Object.fromEntries(Object.entries(toNewItem(draft)).filter(([key, value]) => (item[key as keyof NewItem] ?? null) !== value))
}
