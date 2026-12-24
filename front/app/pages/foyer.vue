<script setup lang="ts">
import { invitationUrl } from '~/lib/invitation'

definePageMeta({ middleware: 'household' })

const ROLES = { owner: 'Propriétaire', member: 'Membre' } as const
const formatDay = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long' })

const { account } = useAccount()
const { household } = useHousehold()
const { members, invitations, isOwner, load, invite, cancelInvitation, removeMember } = useMembers(() => household.value?.id)
const created = ref<CreatedInvitation>()

const loading = useSubmission(load)
const inviting = useSubmission(async () => {
  created.value = await invite()
})

const target = ref('')
const cancelling = useSubmission(async () => {
  await cancelInvitation(target.value)
  if (created.value?.id === target.value) created.value = undefined
})
const removing = useSubmission(() => removeMember(target.value))

function actOn(id: string, action: { submit: () => Promise<void> }) {
  target.value = id
  return action.submit()
}

const pending = computed(() => [loading, inviting, cancelling, removing].some(action => action.pending.value))
const failure = computed(() => [loading, inviting, cancelling, removing].map(action => action.errors.value.message).find(Boolean))
const origin = window.location.origin

onMounted(loading.submit)
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        :titre="household?.name ?? 'Notre foyer'"
        retour="/"
      />
    </template>

    <UxErreur :texte="failure" />
    <UxBouton
      variante="secondaire"
      vers="/congelateurs"
    >
      Congélateurs et tiroirs
    </UxBouton>
    <UxCarte titre="Membres">
      <UxLigne
        v-for="member in members"
        :key="member.id"
        :titre="member.firstName"
        :detail="member.userId === account?.id ? `${ROLES[member.role]} (vous)` : ROLES[member.role]"
        pastille
        :action="isOwner && member.role !== 'owner' ? 'Retirer' : undefined"
        :confirmation="`Retirer ${member.firstName} du foyer ?`"
        :desactive="pending"
        @agir="actOn(member.id, removing)"
      />
      <UxBouton
        v-if="isOwner"
        icone="partager"
        :desactive="pending"
        @click="inviting.submit"
      >
        Inviter par lien
      </UxBouton>
    </UxCarte>
    <UxCarte
      v-if="created"
      titre="Lien d’invitation"
    >
      <UxPartage
        libelle="Lien à envoyer"
        :lien="invitationUrl(origin, created.token)"
        message="Rejoins notre foyer sur Givre, pour savoir ce qu’il y a dans nos congélateurs."
        aide="Pour une seule personne. Il ne sera plus affiché ensuite."
      />
    </UxCarte>
    <UxCarte
      v-if="invitations.length"
      titre="Invitations en attente"
    >
      <UxLigne
        v-for="invitation in invitations"
        :key="invitation.id"
        :titre="invitation.id === created?.id ? 'Nouveau lien' : 'Lien envoyé'"
        :detail="`Expire le ${formatDay.format(new Date(invitation.expiresAt))}`"
        action="Annuler"
        :desactive="pending"
        @agir="actOn(invitation.id, cancelling)"
      />
    </UxCarte>
  </UxEcran>
</template>
