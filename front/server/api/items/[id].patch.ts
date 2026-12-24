export default defineEventHandler(async event =>
  toItem(await symfony<SymfonyItem>(event, `/api/items/${readRouteId(event)}`, { method: 'PATCH', body: fromItem(await readBody<Partial<NewItem>>(event)) })))
