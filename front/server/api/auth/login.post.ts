/** Connexion par mot de passe. */
export default defineEventHandler(async (event) => {
  saveSessionCookies(event, await symfonyPublic<SessionTokens>(event, '/api/auth/sessions/password', { method: 'POST', body: await readBody(event) }))
  return sendNoContent(event)
})
