export type ReminderType = 'to_finish' | 'check' | 'summary'

/** Un rappel hebdomadaire de la personne connectée. */
export interface Reminder {
  id: string
  type: ReminderType
  enabled: boolean
  /** De 1 (lundi) à 7 (dimanche). */
  weekday: number
  /** HH:MM, dans le fuseau de la personne. */
  time: string
}

export type ReminderChange = Partial<Pick<Reminder, 'enabled' | 'weekday' | 'time'>>
