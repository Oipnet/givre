/** Membres et invitations en cours d'un foyer. */
export function useMembers(householdId: () => string | undefined) {
  const { account } = useAccount()
  const members = ref<Member[]>([])
  const invitations = ref<Invitation[]>([])

  const isOwner = computed(() => members.value.some(({ userId, role }) => userId === account.value?.id && role === 'owner'))

  async function load() {
    const path = `/api/households/${householdId()}` as const
    ;[members.value, invitations.value] = await Promise.all([
      $fetch<Member[]>(`${path}/members`),
      $fetch<Invitation[]>(`${path}/invitations`),
    ])
  }

  async function invite() {
    const created = await $fetch<CreatedInvitation>(`/api/households/${householdId()}/invitations`, { method: 'POST' })
    invitations.value.push({ id: created.id, expiresAt: created.expiresAt })
    return created
  }

  async function cancelInvitation(id: string) {
    await $fetch(`/api/invitations/${id}`, { method: 'DELETE' })
    invitations.value = invitations.value.filter(invitation => invitation.id !== id)
  }

  async function removeMember(id: string) {
    await $fetch(`/api/members/${id}`, { method: 'DELETE' })
    members.value = members.value.filter(member => member.id !== id)
  }

  return { members, invitations, isOwner, load, invite, cancelInvitation, removeMember }
}
