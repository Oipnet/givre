/**
 * Transforme une phrase en produits, sans rien enregistrer. Symfony appelle Claude, et garde la clé.
 * 422 : la phrase n'a pas été comprise. 429 : trop de phrases. 503 : Claude ne répond pas, ou aucune clé n'est configurée.
 */
export default defineEventHandler(async (event): Promise<Dictation> => {
  const { text } = await readBody<{ text: string }>(event)
  return symfony<Dictation>(event, `/api/households/${readRouteId(event)}/dictations`, { method: 'POST', body: { text } })
})
