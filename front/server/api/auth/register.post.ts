export default defineEventHandler(async (event) => {
  await symfonyPublic(event, '/api/auth/registrations', { method: 'POST', body: await readBody(event) })
  return sendNoContent(event)
})
