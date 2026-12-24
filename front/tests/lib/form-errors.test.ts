import { describe, expect, it } from 'vitest'
import { toFormErrors } from '../../app/lib/form-errors'

describe('toFormErrors', () => {
  it('range le premier message de chaque champ', () => {
    const violations = [
      { propertyPath: 'email', message: 'Indiquez votre email.' },
      { propertyPath: 'email', message: 'Cet email n’est pas valide.' },
      { propertyPath: 'firstName', message: 'Indiquez votre prénom.' },
    ]

    expect(toFormErrors({ data: { message: 'email: …', data: { violations } } })).toEqual({
      fields: { email: 'Indiquez votre email.', firstName: 'Indiquez votre prénom.' },
      message: '',
    })
  })

  it('montre le message du serveur quand aucun champ n’est en cause', () => {
    expect(toFormErrors({ data: { message: 'Email ou mot de passe incorrect.' } })).toEqual({
      fields: {},
      message: 'Email ou mot de passe incorrect.',
    })
  })

  it('parle du réseau quand rien n’a répondu', () => {
    expect(toFormErrors(new Error('Failed to fetch')).message).toContain('réseau')
  })
})
