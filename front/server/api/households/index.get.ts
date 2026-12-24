/** Foyers de la personne connectée, du plus ancien au plus récent. */
export default defineEventHandler(event => symfony<Household[]>(event, '/api/households'))
