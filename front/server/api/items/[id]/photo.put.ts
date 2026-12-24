const MAX_BYTES = 2_000_000

/** Reçoit une image JPEG, à la place de la précédente. */
export default defineEventHandler(async (event) => {
  const tooLarge = () => createError({ status: 413, message: 'Cette photo est trop lourde.' })
  if (Number(getRequestHeader(event, 'content-length')) > MAX_BYTES) throw tooLarge()
  const image = await readRawBody(event, false)
  if (image && image.length > MAX_BYTES) throw tooLarge()

  await symfony(event, `/api/items/${readRouteId(event)}/photo`, { method: 'POST', body: { content: image?.toString('base64') ?? '' } })
  return sendNoContent(event)
})
