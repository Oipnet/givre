const MAX_SIDE = 1280

/** Le message est au même endroit que dans une erreur du serveur : useSubmission() le montre tel quel. */
const unreadable = () => createError({ data: { message: 'Cette image ne peut pas être lue. Essayez-en une autre.' } })

/** Réduit une photo avant l'envoi. L'image est redessinée : ses métadonnées, dont le lieu de prise de vue, disparaissent. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw unreadable()
  })
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(image.width * scale)
  canvas.height = Math.round(image.height * scale)
  const context = canvas.getContext('2d')!
  // Le JPEG n'a pas de transparence : sans ce fond, elle deviendrait noire.
  context.fillStyle = 'white'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  image.close()

  return new Promise((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(unreadable()), 'image/jpeg', 0.8))
}
