/** Sans accents, ni majuscules, ni ponctuation : « Bœuf haché » devient « boeuf hache ». */
export function normalize(text: string): string {
  return text.toLowerCase().replaceAll('œ', 'oe').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** « Steaks hachés » devient « steak hache ». Un mot court garde sa fin : « bus », « riz ». */
export function singular(text: string): string {
  return normalize(text).split(' ').map(word => word.length > 3 ? word.replace(/[sx]$/, '') : word).join(' ')
}

/** Les mêmes mots, au singulier ou au pluriel. */
export const sameWords = (a: string, b: string) => singular(a) === singular(b)

/** Chaque mot cherché commence un mot du texte, ou n'en diffère que par le pluriel : « steaks hac » trouve « Steak haché ». */
export function matches(text: string, query: string): boolean {
  const words = normalize(text).split(' ')
  return normalize(query).split(' ').every(part => words.some(word => word.startsWith(part) || sameWords(word, part)))
}

export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('fr') + text.slice(1)
}
