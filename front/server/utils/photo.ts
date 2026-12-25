import type { H3Event } from 'h3'
import { createError, getRequestHeader, readRawBody } from 'h3'

const MAX_BYTES = 2_000_000

/** Lit l'image JPEG envoyée par le navigateur, en base64 comme l'attend Symfony. */
export async function readPhoto(event: H3Event): Promise<string> {
  const tooLarge = () => createError({ status: 413, message: 'Cette photo est trop lourde.' })
  if (Number(getRequestHeader(event, 'content-length')) > MAX_BYTES) throw tooLarge()
  const image = await readRawBody(event, false)
  if (image && image.length > MAX_BYTES) throw tooLarge()
  return image?.toString('base64') ?? ''
}
