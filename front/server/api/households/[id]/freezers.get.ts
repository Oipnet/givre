export default defineEventHandler(event => symfony<Freezer[]>(event, `/api/households/${readRouteId(event)}/freezers`))
