import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../../app/assets/css/main.css', import.meta.url), 'utf8')
const [lightCss = '', darkCss = ''] = css.split('@media (prefers-color-scheme: dark)')

function colors(source: string): Record<string, string> {
  return Object.fromEntries(
    [...source.matchAll(/--color-([\w-]+):\s*(#[\da-f]{6})/gi)].map(([, name, value]) => [name, value]),
  )
}

const light = colors(lightCss)
const themes = { clair: light, sombre: { ...light, ...colors(darkCss) } }

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5]
    .map(start => Number.parseInt(hex.slice(start, start + 2), 16) / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (high + 0.05) / (low + 0.05)
}

// Couples texte et fond utilisés par les composants de components/ux.
const pairs = [
  ['encre', 'fond'],
  ['fond', 'encre'],
  ['encre', 'tiroir'],
  ['encre', 'poignee'],
  ['discret', 'poignee'],
  ['discret', 'fond'],
  ['discret', 'tiroir'],
  ['discret', 'trait'],
  ['touche-encre', 'fond'],
  ['touche-encre', 'tiroir'],
  ['touche-encre', 'touche'],
  ['action-encre', 'action'],
  ['entete-encre', 'entete'],
  ['entete-encre', 'onglet'],
  ['entete-encre', 'camera'],
  ['bientot-encre', 'bientot'],
  ['depasse-encre', 'depasse'],
  ['depasse', 'fond'],
] as const

describe.each(Object.entries(themes))('thème %s', (_name, theme) => {
  it.each(pairs)('le texte « %s » est lisible sur « %s »', (text, background) => {
    expect(contrast(theme[text]!, theme[background]!)).toBeGreaterThanOrEqual(4.5)
  })
})
