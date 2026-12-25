/**
 * Reconnaît les produits d'une image JPEG, sans rien enregistrer. Symfony appelle Claude, et garde la clé.
 * 422 : la réponse de Claude est inutilisable. 429 : trop de photos. 503 : Claude ne répond pas, ou aucune clé n'est configurée.
 */
export default defineEventHandler(async (event): Promise<PhotoReading> => {
  const content = await readPhoto(event)
  return symfony<PhotoReading>(event, `/api/households/${readRouteId(event)}/photo-readings`, { method: 'POST', body: { content } })
})
