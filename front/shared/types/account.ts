/** Le compte connecté. */
export interface Account {
  id: string
  email: string
  firstName: string
}

export interface RegistrationStatus {
  /** Faux si un compte ne se crée que sur invitation. */
  open: boolean
}
