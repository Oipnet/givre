/**
 * Le jeton d'une invitation suit la personne invitée de page en page, jusque dans l'email de connexion.
 * Il est toujours après le « # », que le navigateur n'envoie à aucun serveur.
 */
const TOKEN = /^[0-9a-f]{64}$/

export interface Destination {
  path: string
  hash?: string
}

/** Lit l'invitation dans l'adresse de /invitation, /connexion ou /inscription. */
export function readInvitation(hash: string): string | undefined {
  const token = hash.replace(/^#/, '')
  return TOKEN.test(token) ? token : undefined
}

/** Lit l'adresse reçue par email : le jeton de connexion, parfois suivi d'un point et d'une invitation. */
export function readLoginLink(hash: string): { token: string, invitation?: string } {
  const [token = '', invitation = ''] = hash.replace(/^#/, '').split('.')
  return { token, invitation: readInvitation(invitation) }
}

/** Retrouve la partie après le « # » dans un lien de connexion collé, même entouré du texte de l'email. */
export function readPastedLink(text: string): string | undefined {
  return /\/connexion\/lien(#[0-9a-z.]+)/i.exec(text)?.[1]?.replace(/\.$/, '')
}

export function withInvitation(path: string, invitation?: string): Destination {
  return invitation ? { path, hash: `#${invitation}` } : { path }
}

/** Écran ouvert après la connexion : l'invitation en cours, sinon la page demandée avant de se connecter. */
export function afterLogin(invitation?: string, returnAddress = '/'): Destination | string {
  return invitation ? withInvitation('/invitation', invitation) : returnAddress
}

/** Lien à envoyer à la personne invitée. */
export function invitationUrl(origin: string, token: string): string {
  return `${origin}/invitation#${token}`
}
