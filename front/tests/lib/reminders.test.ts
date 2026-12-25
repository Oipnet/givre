import type { Reminder } from '../../shared/types/reminder'
import { describe, expect, it } from 'vitest'
import { sortReminders } from '../../app/lib/reminders'

const reminder = (type: string) => ({ id: type, type, enabled: true, weekday: 1, time: '18:00' }) as Reminder

describe('sortReminders', () => {
  it('garde l’ordre de l’écran et ignore un type inconnu', () => {
    const sorted = sortReminders(['summary', 'recettes', 'to_finish', 'check'].map(reminder))

    expect(sorted.map(({ type }) => type)).toEqual(['to_finish', 'check', 'summary'])
  })
})
