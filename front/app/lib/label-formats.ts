import type { LabelFormats, LabelOutput, SheetFormat, ThermalFormat } from '../../shared/types/label'

export const A4 = { width: 210, height: 297 }

/** En millimètres : des marges tapées au dixième près peuvent dépasser d'un rien. */
const TOLERANCE = 0.05

/** Un rectangle, en millimètres, depuis le coin en haut à gauche. */
export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export const SHEET_PRESETS: readonly { name: string, format: SheetFormat }[] = [
  { name: '21 par feuille, 63,5 × 38,1', format: { columns: 3, rows: 7, width: 63.5, height: 38.1, marginTop: 15.15, marginLeft: 7.25, gapX: 2.5, gapY: 0 } },
  { name: '24 par feuille, 70 × 37', format: { columns: 3, rows: 8, width: 70, height: 37, marginTop: 0.5, marginLeft: 0, gapX: 0, gapY: 0 } },
  { name: '14 par feuille, 99,1 × 38,1', format: { columns: 2, rows: 7, width: 99.1, height: 38.1, marginTop: 15.15, marginLeft: 4.65, gapX: 2.5, gapY: 0 } },
]

export const THERMAL_PRESETS: readonly { name: string, format: ThermalFormat }[] = [
  { name: '62 × 40', format: { width: 62, height: 40, padding: 3 } },
  { name: '50 × 30', format: { width: 50, height: 30, padding: 2 } },
  { name: '40 × 30', format: { width: 40, height: 30, padding: 2 } },
  { name: '100 × 50', format: { width: 100, height: 50, padding: 3 } },
]

/** Ce qui sert tant que le foyer n'a rien réglé. */
export const DEFAULT_FORMATS: LabelFormats = { sheet: SHEET_PRESETS[0]!.format, thermal: THERMAL_PRESETS[0]!.format }

/** Les étiquettes d'une planche, de gauche à droite puis de haut en bas. */
export function sheetCells({ columns, rows, width, height, marginTop, marginLeft, gapX, gapY }: SheetFormat): Box[] {
  return Array.from({ length: columns * rows }, (_, index) => ({
    x: marginLeft + (index % columns) * (width + gapX),
    y: marginTop + Math.floor(index / columns) * (height + gapY),
    width,
    height,
  }))
}

/** Marge intérieure d'une étiquette de planche : une feuille se décale toujours un peu dans l'imprimante. */
export const sheetPadding = ({ width, height }: SheetFormat) => Math.min(3, Math.min(width, height) / 10)

/**
 * Répartit des étiquettes sur des feuilles, à partir de la case `first` (comptée depuis 0) de la première.
 * Rend les cases occupées de chaque feuille.
 */
export function placeOnSheets(format: SheetFormat, count: number, first: number): Box[][] {
  const cells = sheetCells(format)
  const sheets: Box[][] = []
  for (let placed = 0, start = first; placed < count; start = 0) {
    const used = cells.slice(start, start + count - placed)
    if (!used.length) break
    sheets.push(used)
    placed += used.length
  }
  return sheets
}

/** Les réglages tels qu'ils sont écrits dans les champs. */
export type FormatTexts<Output extends LabelOutput> = Record<keyof LabelFormats[Output], string>

/** Les champs, avec leurs bornes. Le serveur applique les mêmes (`SheetFormat` et `ThermalFormat`). */
export const FORMAT_FIELDS = {
  sheet: {
    columns: { label: 'Colonnes', min: 1, max: 20, whole: true },
    rows: { label: 'Rangées', min: 1, max: 40, whole: true },
    width: { label: 'Largeur (mm)', min: 10, max: 210 },
    height: { label: 'Hauteur (mm)', min: 10, max: 297 },
    marginTop: { label: 'Marge haute (mm)', min: 0, max: 297 },
    marginLeft: { label: 'Marge gauche (mm)', min: 0, max: 210 },
    gapX: { label: 'Espace entre colonnes (mm)', min: 0, max: 210 },
    gapY: { label: 'Espace entre rangées (mm)', min: 0, max: 297 },
  },
  thermal: {
    width: { label: 'Largeur (mm)', min: 10, max: 300 },
    height: { label: 'Hauteur (mm)', min: 10, max: 300 },
    padding: { label: 'Marge intérieure (mm)', min: 0, max: 20 },
  },
} as const satisfies { [Output in LabelOutput]: Record<keyof LabelFormats[Output], { label: string, min: number, max: number, whole?: boolean }> }

/** « 38,1 ». */
export const formatNumber = (value: number) => String(value).replace('.', ',')

export function formatTexts<Output extends LabelOutput>(format: LabelFormats[Output]): FormatTexts<Output> {
  return Object.fromEntries(Object.entries(format).map(([key, value]) => [key, formatNumber(value)])) as FormatTexts<Output>
}

export interface ReadFormat<Output extends LabelOutput> {
  /** Absent tant qu'un champ est incorrect. Il peut dépasser de la feuille : voir `problem`. */
  format?: LabelFormats[Output]
  /** Une erreur par champ. */
  errors: Partial<Record<keyof LabelFormats[Output], string>>
  /** Pourquoi ces mesures, correctes une par une, ne vont pas ensemble. */
  problem?: string
}

/** Lit les champs. Le réglage ne peut s'enregistrer que sans `errors` ni `problem`. */
export function readFormat<Output extends LabelOutput>(output: Output, texts: FormatTexts<Output>): ReadFormat<Output> {
  const errors: Record<string, string> = {}
  const values: Record<string, number> = {}
  for (const [key, { min, max, ...field }] of Object.entries(FORMAT_FIELDS[output])) {
    const text = texts[key as keyof typeof texts].trim().replace(',', '.')
    const value = Number(text)
    const whole = 'whole' in field
    if (!/^\d+(\.\d*)?$/.test(text) || (whole && !Number.isInteger(value))) errors[key] = whole ? 'Écrivez un nombre entier.' : 'Écrivez un nombre, comme 38,1.'
    else if (value < min || value > max) errors[key] = `Entre ${min} et ${max}.`
    else values[key] = value
  }
  if (Object.keys(errors).length) return { errors: errors as ReadFormat<Output>['errors'] }

  const format = values as unknown as LabelFormats[Output]
  return { format, errors: {}, problem: output === 'sheet' ? sheetProblem(format as SheetFormat) : thermalProblem(format as ThermalFormat) }
}

export function sheetProblem(format: SheetFormat): string | undefined {
  const last = sheetCells(format).at(-1)!
  const tooWide = Math.max(0, last.x + last.width - A4.width)
  const tooHigh = Math.max(0, last.y + last.height - A4.height)
  const excess = [
    tooWide > TOLERANCE && `${formatNumber(roundUp(tooWide))} mm en largeur`,
    tooHigh > TOLERANCE && `${formatNumber(roundUp(tooHigh))} mm en hauteur`,
  ].filter(Boolean)
  return excess.length ? `Ça dépasse de la feuille A4 : ${excess.join(' et ')}. Réduisez une marge ou une taille.` : undefined
}

function thermalProblem({ width, height, padding }: ThermalFormat): string | undefined {
  return Math.min(width, height) - 2 * padding < 5 ? 'La marge intérieure ne laisse pas de place au texte.' : undefined
}

const roundUp = (value: number) => Math.ceil(value * 10 - 1e-6) / 10
