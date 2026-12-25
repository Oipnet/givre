import { encode } from 'uqr'
import type { Item } from '../../shared/types/item'

/** Ce qui s'imprime sur une étiquette. */
export interface Label {
  name: string
  /** « 2 portions », ou « Portion 1 sur 2 ». */
  portion: string
  /** AAAA-MM-JJ. */
  frozenOn: string
  bestBefore: string
  code: string
  /** Contenu du QR code. */
  address: string
}

/** Base 32 de Crockford : ni I, ni L, ni O, ni U, faciles à confondre à la lecture. */
const DIGITS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const ADDRESS = /\/E\/([0-9A-HJKMNP-TV-Z]{26})\/?$/i

/** Les 128 bits d'un UUID en 26 caractères. */
function toBase32(uuid: string): string {
  let rest = BigInt(`0x${uuid.replaceAll('-', '')}`)
  let text = ''
  for (let i = 0; i < 26; i++) {
    text = DIGITS[Number(rest & 31n)]! + text
    rest >>= 5n
  }
  return text
}

/** Identifiant court d'un article, à lire sur l'étiquette. Il suffit à distinguer deux plats, pas à en retrouver un à coup sûr. */
export const shortCode = (itemId: string) => toBase32(itemId).slice(-4)

/**
 * Adresse portée par le QR code : « HTTPS://GIVRE.EXAMPLE/E/ » puis l'identifiant de l'article.
 * Un QR code est plus petit, donc plus lisible, avec des majuscules seulement.
 *
 * Des étiquettes restent des mois au congélateur : ne pas changer cette forme, et continuer à lire l'ancienne.
 */
export const labelAddress = (itemId: string, origin: string) => `${origin}/E/${toBase32(itemId)}`.toUpperCase()

/** L'article d'une étiquette, quel que soit le domaine où elle a été imprimée. `undefined` pour un autre QR code. */
export function readLabelAddress(address: string): string | undefined {
  const text = ADDRESS.exec(address)?.[1]?.toUpperCase()
  if (!text) return undefined
  let value = 0n
  for (const digit of text) value = value * 32n + BigInt(DIGITS.indexOf(digit))
  const hex = value.toString(16).padStart(32, '0')
  return hex.length > 32 ? undefined : hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')
}

/** Les étiquettes d'un lot : une par portion, ou une seule pour toutes. */
export function labelsOf(item: Item, { onePerPortion, origin }: { onePerPortion: boolean, origin: string }): Label[] {
  const { id, name, quantity, frozenOn, bestBefore } = item
  const label = { name, frozenOn, bestBefore, code: shortCode(id), address: labelAddress(id, origin) }
  if (!onePerPortion || quantity < 2) return [{ ...label, portion: `${quantity} portion${quantity > 1 ? 's' : ''}` }]
  return Array.from({ length: quantity }, (_, index) => ({ ...label, portion: `Portion ${index + 1} sur ${quantity}` }))
}

/** Les carrés d'un QR code, ligne par ligne, sans marge. Vrai : noir. */
export const qrModules = (text: string): boolean[][] => encode(text, { ecc: 'M', border: 0 }).data

/** Une ligne de texte, en millimètres. `y` est la ligne de base. */
export interface LabelText {
  text: string
  x: number
  y: number
  size: number
  bold: boolean
  centered?: boolean
}

export interface LabelLayout {
  width: number
  height: number
  texts: LabelText[]
  /** Absent si l'étiquette est trop petite pour qu'il soit lisible. */
  qr?: { x: number, y: number, size: number, modules: boolean[][] }
}

/** Largeur d'un texte écrit en taille 1. */
export type Measure = (text: string, bold: boolean) => number

/** Côté d'un carré du QR code, en millimètres. En dessous, un téléphone ou une imprimante thermique le brouille. */
const MIN_MODULE = 0.4
/** Bord blanc du QR code, en carrés. La norme en demande 4 : l'espace autour de lui donne le reste. */
const QUIET = 2
/** Tailles des dates, en millimètres : la plus petite encore lisible, et celle à partir de laquelle le QR code peut grandir. */
const MIN_TEXT = 1.8
const GOOD_TEXT = 2.8
const LINE = 1.35
const GAP = 1.5

const shortDate = (date: string) => date.split('-').reverse().join('/')

/** Place le contenu dans une étiquette, à la plus grande taille possible. */
export function layoutLabel(label: Label, { width, height, padding }: { width: number, height: number, padding: number }, measure: Measure): LabelLayout {
  const inner = { width: width - 2 * padding, height: height - 2 * padding }
  const modules = qrModules(label.address)
  const count = modules.length + 2 * QUIET
  const smallest = count * MIN_MODULE
  // Une étiquette en hauteur a son QR code sous le texte, les autres à droite.
  const upright = inner.height > inner.width

  /** Place laissée au texte par un QR code de ce côté, et son identifiant dessous. */
  const besides = (side: number) => upright
    ? { width: inner.width, height: inner.height - side - codeHeight(side) - GAP }
    : { width: inner.width - side - GAP, height: inner.height }

  const largest = Math.min(upright ? inner.height * 0.5 : inner.width * 0.44, (upright ? inner.width : inner.height) / (upright ? 1 : 1 + CODE_RATIO * LINE))
  let best: { side: number, body: Body } | undefined
  for (let side = largest; side >= smallest; side -= 0.5) {
    const body = fitBody(label, besides(side), measure)
    if (body.size >= MIN_TEXT && body.size > (best?.body.size ?? 0)) best = { side, body }
    if (body.size >= GOOD_TEXT) break
  }

  if (!best) return { width, height, texts: writeTexts(label, fitBody(label, inner, measure), inner, padding, measure) }

  const { side, body } = best
  const x = upright ? padding + (inner.width - side) / 2 : width - padding - side
  const y = upright ? height - padding - side - codeHeight(side) : padding + (inner.height - side - codeHeight(side)) / 2
  const quiet = QUIET * side / count
  return {
    width,
    height,
    texts: [
      ...writeTexts(label, body, besides(side), padding, measure),
      { text: label.code, x: x + side / 2, y: y + side + side * CODE_RATIO, size: side * CODE_RATIO, bold: true, centered: true },
    ],
    qr: { x: x + quiet, y: y + quiet, size: side - 2 * quiet, modules },
  }
}

const CODE_RATIO = 0.12
const codeHeight = (side: number) => side * CODE_RATIO * LINE

interface Body {
  lines: { text: string, bold: boolean }[]
  size: number
}

/** Les portions et les dates : en toutes lettres si elles tiennent bien, abrégées sinon. */
function fitBody({ portion, frozenOn, bestBefore }: Label, area: { width: number, height: number }, measure: Measure): Body {
  const write = (frozen: string, finish: string): Body => {
    const lines = [{ text: portion, bold: false }, { text: `${frozen} ${shortDate(frozenOn)}`, bold: false }, { text: `${finish} ${shortDate(bestBefore)}`, bold: true }]
    const widest = Math.max(...lines.map(({ text, bold }) => measure(text, bold)))
    // Le nom prend au moins une ligne, un peu plus grande : 5 lignes suffisent à tout loger.
    return { lines, size: Math.max(0, Math.min(5, area.width / widest, area.height / (5 * LINE))) }
  }
  const full = write('Congelé le', 'À finir le')
  return full.size >= 2.2 ? full : write('Congelé', 'À finir')
}

/** Le nom en haut, sur autant de lignes qu'il faut ; les dates en bas. */
function writeTexts({ name }: Label, { lines, size }: Body, area: { width: number, height: number }, padding: number, measure: Measure): LabelText[] {
  const room = area.height - lines.length * size * LINE
  let nameSize = size * 1.8
  let nameLines = wrap(name, area.width / nameSize, measure)
  while (nameSize > size && nameLines.length * nameSize * 1.15 > room) {
    nameSize = Math.max(size, nameSize * 0.95)
    nameLines = wrap(name, area.width / nameSize, measure)
  }
  const kept = Math.max(1, Math.floor(room / (nameSize * 1.15)))
  if (nameLines.length > kept) nameLines = [...nameLines.slice(0, kept - 1), ellipsis(nameLines[kept - 1]!, area.width / nameSize, measure)]

  const bottom = padding + area.height
  return [
    ...nameLines.map((text, index) => ({ text, x: padding, y: padding + nameSize * (0.85 + 1.15 * index), size: nameSize, bold: true })),
    ...lines.map((line, index) => ({ ...line, x: padding, y: bottom - size * (0.3 + LINE * (lines.length - 1 - index)), size })),
  ]
}

/** Coupe entre les mots, et dans un mot plus long que la ligne. */
function wrap(text: string, width: number, measure: Measure): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word
    if (measure(longer, true) <= width) {
      line = longer
      continue
    }
    if (line) lines.push(line)
    line = ''
    for (const letter of word) {
      if (line && measure(line + letter, true) > width) {
        lines.push(line)
        line = ''
      }
      line += letter
    }
  }
  return [...lines, line]
}

function ellipsis(line: string, width: number, measure: Measure): string {
  const letters = [...line]
  while (letters.length && measure(`${letters.join('')}…`, true) > width) letters.pop()
  return `${letters.join('').trimEnd()}…`
}
