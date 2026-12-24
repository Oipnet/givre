export default defineEventHandler(async event => symfony<Household>(event, '/api/households', { method: 'POST', body: await readBody(event) }))
