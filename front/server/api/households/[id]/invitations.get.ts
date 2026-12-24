/** Invitations en cours. La liste est vide pour qui n'est pas propriétaire. */
export default defineEventHandler(event => symfony<Invitation[]>(event, `/api/households/${readRouteId(event)}/invitations`))
