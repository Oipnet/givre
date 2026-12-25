import type { Reminder, ReminderType } from '../../shared/types/reminder'

/** Dans l'ordre de l'écran. */
export const reminderNames: Record<ReminderType, string> = {
  to_finish: 'À finir cette semaine',
  check: 'Vérification des 5 articles',
  summary: 'Résumé de la semaine',
}

const ORDER = Object.keys(reminderNames)

/** Un type que cette version de l'appli ne connaît pas encore n'est pas montré. */
export function sortReminders(reminders: readonly Reminder[]): Reminder[] {
  return reminders
    .filter(({ type }) => Object.hasOwn(reminderNames, type))
    .sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type))
}
