/** Une planche d'étiquettes A4. Toutes les longueurs sont en millimètres. */
export interface SheetFormat {
  columns: number
  rows: number
  /** Taille d'une étiquette. */
  width: number
  height: number
  /** Du bord de la feuille à la première étiquette. */
  marginTop: number
  marginLeft: number
  /** Entre deux colonnes, puis entre deux rangées. */
  gapX: number
  gapY: number
}

/** Une étiquette de rouleau, seule sur sa page. En millimètres. */
export interface ThermalFormat {
  width: number
  height: number
  /** Marge intérieure. */
  padding: number
}

export interface LabelFormats {
  sheet: SheetFormat
  thermal: ThermalFormat
}

/** Où s'impriment les étiquettes. */
export type LabelOutput = keyof LabelFormats

/** Le réglage d'une des deux sorties. */
export type LabelFormat = { [Output in LabelOutput]: { output: Output, format: LabelFormats[Output] } }[LabelOutput]
