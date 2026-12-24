/** Sans accents, ni majuscules, ni ponctuation : « Bœuf haché » devient « boeuf hache ». */
export function normalize(text: string): string {
  return text.toLowerCase().replaceAll('œ', 'oe').normalize('NFD')
    .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** Chaque mot cherché commence un mot du texte : « hari ver » trouve « Haricots verts ». */
export function matches(text: string, query: string): boolean {
  const words = normalize(text).split(' ')
  return normalize(query).split(' ').every(part => words.some(word => word.startsWith(part)))
}

export function capitalize(text: string): string {
  return text.charAt(0).toLocaleUpperCase('fr') + text.slice(1)
}
