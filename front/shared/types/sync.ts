import type { Freezer } from './household'
import type { Item, ItemFields, Movement, NewItem, NewMovement } from './item'
import type { LabelFormat } from './label'
import type { ShoppingFields, ShoppingLine } from './shopping'

/**
 * Un changement fait sur l'appareil, à envoyer au serveur. `id` est un UUID v7 : la réponse le reprend.
 * `at` est l'heure du changement sur l'appareil, au format ISO 8601.
 */
export type Change = { id: string, at: string } & (
  | { kind: 'item.create', item: NewItem }
  /** Seulement les champs modifiés : pour chacun, le dernier modifié gagne. */
  | { kind: 'item.update', itemId: string, fields: ItemFields }
  | { kind: 'movement', movement: NewMovement }
  /** Le réglage d'une sortie, entier : le dernier modifié gagne. */
  | { kind: 'labelFormat.update' } & LabelFormat
  /** Ce qui change sur la liste de courses, pour un produit. Pour chaque champ, le dernier modifié gagne. */
  | { kind: 'shopping.update', key: string, name: string, fields: ShoppingFields }
)

export interface SyncRequest {
  /** Le `cursor` de la dernière réponse enregistrée. `null` la première fois. */
  since: string | null
  /** Heure de l'appareil à l'envoi : elle permet au serveur de corriger une horloge décalée. */
  sentAt: string
  /** Dans l'ordre où ils ont été faits. */
  changes: Change[]
}

export interface SyncNotice {
  /** Identifiant du changement. */
  id: string
  /** À montrer tel quel. */
  message: string
}

/**
 * Un téléphone peut garder une ancienne version de l'appli plusieurs jours :
 * ajouter un champ est permis, en retirer un ou changer son sens ne l'est pas.
 */
export interface SyncResponse {
  /** À renvoyer dans `since` la prochaine fois. Son contenu ne regarde que le serveur. */
  cursor: string
  /** Vrai si tout est renvoyé : ce que l'appareil avait gardé est à remplacer, pas à compléter. */
  reset: boolean
  /** Changements refusés. Les renvoyer ne servirait à rien. */
  refused: SyncNotice[]
  /** Changements enregistrés autrement que demandé, par exemple dans un autre tiroir. */
  adjusted: SyncNotice[]
  /** Articles créés ou changés depuis `since`, complets. */
  items: Item[]
  /** Mouvements enregistrés depuis `since`, sans ordre. Les 500 derniers si tout est renvoyé. */
  movements: Movement[]
  /** Toujours tous les congélateurs, dans l'ordre : celui qui n'y est plus a été retiré. */
  freezers: Freezer[]
  /** Toujours tous les formats d'étiquettes réglés par le foyer. Une sortie absente garde le format par défaut. */
  labelFormats: LabelFormat[]
  /** Toujours tout ce que le foyer a noté pour ses courses. */
  shopping: ShoppingLine[]
}
