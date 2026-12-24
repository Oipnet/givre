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
