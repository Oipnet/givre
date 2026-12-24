/** Aperçu d'une invitation, avant la connexion. */
export default defineEventHandler(async event =>
  symfonyPublic<ReceivedInvitation>(event, '/api/invitations/preview', { method: 'POST', body: await readBody(event) }))
