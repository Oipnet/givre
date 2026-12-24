/** Connexion avec le jeton d'un lien reçu par email. */
export default defineEventHandler(async (event) => {
  saveSessionCookies(event, await symfonyPublic<SessionTokens>(event, '/api/auth/sessions/magic-link', { method: 'POST', body: await readBody(event) }))
  return sendNoContent(event)
})
