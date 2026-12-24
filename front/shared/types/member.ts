export interface Member {
  id: string
  userId: string
  firstName: string
  role: 'owner' | 'member'
}

/** Invitation en cours. */
export interface Invitation {
  id: string
  /** Date ISO 8601. */
  expiresAt: string
}

export interface CreatedInvitation extends Invitation {
  token: string
}

/** Ce que voit la personne invitée. */
export interface ReceivedInvitation {
  householdId: string
  householdName: string
  invitedBy: string
}
