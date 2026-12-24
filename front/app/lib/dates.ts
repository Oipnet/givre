const LONG = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** « 24 mars 2027 », à partir de AAAA-MM-JJ. */
export function longDate(date: string): string {
  return LONG.format(new Date(`${date}T00:00:00Z`)).replace(/^1 /, '1er ')
}
