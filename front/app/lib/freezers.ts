/** Noms courants, proposés dans cet ordre. */
export const FREEZER_NAMES = ['Cuisine', 'Garage', 'Freezer du frigo', 'Cave', 'Cellier', 'Buanderie']

/** Longueur maximale d'un nom de foyer, de congélateur ou d'emplacement, vérifiée aussi par l'API. */
export const NAME_MAX_LENGTH = 80

/** Nombre d'emplacements qu'on peut demander à la création. */
export const MAX_COMPARTMENTS = 12

export type CompartmentKind = 'Tiroir' | 'Étagère'

export interface FreezerLayout {
  kind: CompartmentKind
  count: number
}

/** Un freezer de réfrigérateur n'a le plus souvent qu'une étagère, un congélateur a des tiroirs. */
export function defaultLayout(freezerName: string): FreezerLayout {
  return /freezer/i.test(freezerName) ? { kind: 'Étagère', count: 1 } : { kind: 'Tiroir', count: 3 }
}

/** Noms du haut vers le bas : « Tiroir 1 (haut) », « Tiroir 2 », « Tiroir 3 (bas) ». */
export function compartmentNames({ kind, count }: FreezerLayout): string[] {
  if (count === 1) return [kind]

  return Array.from({ length: count }, (_, index) => {
    const name = `${kind} ${index + 1}`
    if (index === 0) return `${name} (haut)`
    return index === count - 1 ? `${name} (bas)` : name
  })
}

/** Nom proposé pour un emplacement de plus, à la suite de ceux du congélateur. */
export function nextCompartmentName(names: readonly string[]): string {
  const kind = compartmentKind(names)
  const used = new Set(names.map(name => Number(/\d+/.exec(name)?.[0])))
  let number = names.length + 1
  while (used.has(number)) number++

  return `${kind} ${number}`
}

/** « Tiroir » ou « Étagère », d'après le dernier emplacement. */
export function compartmentKind(names: readonly string[]): CompartmentKind {
  return names.at(-1)?.startsWith('Étagère') ? 'Étagère' : 'Tiroir'
}

/** « 1 tiroir », « 3 tiroirs », « 2 étagères ». */
export function describeCompartments(names: readonly string[]): string {
  return `${names.length} ${compartmentKind(names).toLowerCase()}${names.length > 1 ? 's' : ''}`
}

/**
 * Le nom lui-même s'il est libre, sinon le même avec un numéro : une pièce peut avoir deux congélateurs.
 * « Cuisine » donne « Cuisine 2 », puis « Cuisine 3 ».
 */
export function freeName(name: string, taken: readonly string[]): string {
  const isTaken = (candidate: string) => taken.some(other => sameName(other, candidate))
  const wanted = name.trim()
  if (!isTaken(wanted)) return wanted

  const [, base = wanted, last = '1'] = /^(.*\S)\s+(\d{1,3})$/.exec(wanted) ?? []
  for (let number = Number(last) + 1; ; number++) {
    const suffix = ` ${number}`
    const candidate = base.slice(0, NAME_MAX_LENGTH - suffix.length) + suffix
    if (!isTaken(candidate)) return candidate
  }
}

export function sameName(a: string, b: string): boolean {
  return a.trim().localeCompare(b.trim(), 'fr', { sensitivity: 'base' }) === 0
}
