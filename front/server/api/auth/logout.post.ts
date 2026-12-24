export default defineEventHandler(async (event) => {
  const { refreshToken } = readSessionCookies(event)

  // D'abord Symfony : s'il est en panne, la personne reste connectée et peut réessayer.
  if (refreshToken) await symfonyPublic(event, '/api/auth/sessions/revoke', { method: 'POST', body: { token: refreshToken } })
  clearSessionCookies(event)
  return sendNoContent(event)
})
