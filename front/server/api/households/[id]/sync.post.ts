/**
 * Reçoit la file d'un appareil, et rend ce qui a changé dans le foyer depuis son dernier passage.
 * Renvoyer la même demande est sans risque : rien n'est compté deux fois.
 */
export default defineEventHandler(async (event) => {
  const { since, sentAt, changes } = await readBody<SyncRequest>(event)
  if (!Array.isArray(changes)) throw createError({ status: 400, message: 'La demande est incomplète.' })

  return toSyncResponse(await symfony<SymfonySyncResponse>(event, `/api/households/${readRouteId(event)}/sync`, {
    method: 'POST',
    body: { since, sentAt, changes: changes.map(fromChange) },
  }))
})
