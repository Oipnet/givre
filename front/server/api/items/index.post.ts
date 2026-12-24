export default defineEventHandler(async event =>
  toItem(await symfony<SymfonyItem>(event, '/api/items', { method: 'POST', body: fromItem(await readBody<NewItem>(event)) })))
