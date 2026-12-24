/** Seule réponse qui contient le jeton du lien. */
export default defineEventHandler(event => symfony<CreatedInvitation>(event, `/api/households/${readRouteId(event)}/invitations`, { method: 'POST' }))
