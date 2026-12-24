/** Vrai sur grand écran, à la même largeur que `lg:` de Tailwind. Suit la taille de la fenêtre. */
export function useWideScreen() {
  const media = window.matchMedia('(width >= 64rem)')
  const wide = ref(media.matches)
  const update = () => {
    wide.value = media.matches
  }
  onMounted(() => media.addEventListener('change', update))
  onUnmounted(() => media.removeEventListener('change', update))
  return wide
}
