export default defineEventHandler(async (event) => {
  await symfonyPublic(event, '/api/auth/magic-links', { method: 'POST', body: await readBody(event) })
  return sendNoContent(event)
})
