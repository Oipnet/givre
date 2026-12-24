/** Où revenir depuis une page ouverte à partir de la fiche d'un produit : son volet sur grand écran, sinon sa page. */
export function useSheetAddress(itemId: string) {
  const from = String(useRouter().options.history.state.back ?? '')
  return /^\/\?(.*&)?produit=/.test(from) ? from : `/produits/${itemId}`
}
