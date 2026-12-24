export default defineEventHandler((event) => {
  const allowed = isAllowedOrigin(event.method, {
    site: getHeader(event, 'sec-fetch-site'),
    origin: getHeader(event, 'origin'),
    host: getHeader(event, 'host'),
  })

  if (!allowed) throw createError({ status: 403, message: 'Cette demande ne vient pas de Givre.' })
})
