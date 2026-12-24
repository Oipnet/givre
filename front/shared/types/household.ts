export interface Household {
  id: string
  name: string
}

/** Un congélateur et ses emplacements, dans l'ordre choisi par le foyer. */
export interface Freezer {
  id: string
  name: string
  compartments: Compartment[]
}

/** Un tiroir ou une étagère. */
export interface Compartment {
  id: string
  name: string
}

export interface NewFreezer {
  name: string
  /** Noms des emplacements, du haut vers le bas. */
  compartments: string[]
}

export interface NewHousehold {
  name: string
  freezers: NewFreezer[]
}
