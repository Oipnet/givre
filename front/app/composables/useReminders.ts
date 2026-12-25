import { sortReminders } from '~/lib/reminders'

/** Les rappels de la personne connectée, dans un foyer. */
export function useReminders(householdId: () => string | undefined) {
  const reminders = ref<Reminder[]>([])
  let sending: Promise<unknown> = Promise.resolve()

  async function load() {
    reminders.value = sortReminders(await $fetch<Reminder[]>(`/api/households/${householdId()}/reminders`))
  }

  /** Visible tout de suite. Les envois se suivent : le dernier choix est toujours le dernier enregistré. */
  async function change(id: string, changed: ReminderChange) {
    reminders.value = reminders.value.map(reminder => reminder.id === id ? { ...reminder, ...changed } : reminder)
    const sent = sending.then(() => $fetch(`/api/reminders/${id}`, { method: 'PATCH', body: changed }))
    sending = sent.catch(() => {})
    try {
      await sent
    }
    catch (error) {
      // L'écran doit montrer ce qui est vraiment enregistré.
      await load().catch(() => {})
      throw error
    }
  }

  return { reminders, load, change }
}
