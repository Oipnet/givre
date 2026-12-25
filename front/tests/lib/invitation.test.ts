import { describe, expect, it } from 'vitest'
import { afterLogin, invitationUrl, readInvitation, readLoginLink, readPastedLink, withInvitation } from '../../app/lib/invitation'

const LOGIN = 'a'.repeat(64)
const INVITATION = 'b'.repeat(64)

describe('l’invitation dans l’adresse', () => {
  it('relit le lien envoyé à la personne invitée', () => {
    const url = new URL(invitationUrl('https://givre.example', INVITATION))

    expect(url.pathname).toBe('/invitation')
    expect(url.search).toBe('')
    expect(readInvitation(url.hash)).toBe(INVITATION)
  })

  it('ignore un texte qui n’est pas un jeton', () => {
    for (const hash of ['', '#', '#section', `#${INVITATION}0`, `#${INVITATION.toUpperCase()}`]) {
      expect(readInvitation(hash), hash).toBeUndefined()
    }
  })

  it('sépare le jeton de connexion et l’invitation du lien reçu par email', () => {
    expect(readLoginLink(`#${LOGIN}.${INVITATION}`)).toEqual({ token: LOGIN, invitation: INVITATION })
    expect(readLoginLink(`#${LOGIN}`)).toEqual({ token: LOGIN, invitation: undefined })
    expect(readLoginLink('')).toEqual({ token: '', invitation: undefined })
  })

  it('retrouve le lien de connexion dans un texte collé', () => {
    const link = `https://givre.example/connexion/lien#${LOGIN}`

    expect(readPastedLink(link)).toBe(`#${LOGIN}`)
    expect(readPastedLink(`${link}.${INVITATION}`)).toBe(`#${LOGIN}.${INVITATION}`)
    expect(readPastedLink(`Bonjour,\n${link}.\nÀ bientôt`)).toBe(`#${LOGIN}`)
    expect(readPastedLink('https://givre.example/connexion')).toBeUndefined()
    expect(readPastedLink('')).toBeUndefined()
  })

  it('ramène à l’invitation après la connexion, sinon à la page demandée ou à l’accueil', () => {
    expect(afterLogin(INVITATION)).toEqual({ path: '/invitation', hash: `#${INVITATION}` })
    expect(afterLogin(INVITATION, '/e/ABC')).toEqual({ path: '/invitation', hash: `#${INVITATION}` })
    expect(afterLogin(undefined, '/e/ABC')).toBe('/e/ABC')
    expect(afterLogin()).toBe('/')
    expect(withInvitation('/inscription')).toEqual({ path: '/inscription' })
  })
})
