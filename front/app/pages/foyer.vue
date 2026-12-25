<script setup lang="ts">
import { describeCompartments } from '~/lib/freezers'
import { invitationUrl } from '~/lib/invitation'

definePageMeta({ middleware: 'household' })

const ROLES = { owner: 'Propriétaire', member: 'Membre' } as const
const formatDay = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long' })

const { account } = useAccount()
const { household } = useHousehold()
const { members, invitations, isOwner, load, invite, cancelInvitation, removeMember } = useMembers(() => household.value?.id)
const { freezers, load: loadFreezers } = useFreezers()
const { installed } = useInstallation()
const { state: notifications, publicKey, load: loadNotifications, enable, disable } = useNotifications()
const created = ref<CreatedInvitation>()

const loading = useSubmission(() => Promise.all([load(), loadFreezers(), loadNotifications()]))
const inviting = useSubmission(async () => {
  created.value = await invite()
})

const enabling = useSubmission(enable)
const disabling = useSubmission(disable)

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
  <UxEcran disposition="large">
    <template #entete>
      <UxEntete
        :titre="household?.name ?? 'Notre foyer'"
        retour="/"
      />
    </template>

    <UxErreur :texte="failure" />
    <UxColonnes>
      <UxSelonEcran sur="telephone">
        <UxBouton
          variante="secondaire"
          vers="/congelateurs"
        >
          Congélateurs et tiroirs
        </UxBouton>
      </UxSelonEcran>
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
      <UxSelonEcran sur="ordinateur">
        <UxCarte titre="Congélateurs">
          <UxLigneOrdre
            v-for="freezer in freezers"
            :key="freezer.id"
            :nom="freezer.name"
            :detail="describeCompartments(freezer.compartments.map(({ name }) => name))"
            :vers="`/congelateurs/${freezer.id}`"
            premier
            dernier
          />
          <UxBouton vers="/congelateurs">
            Gérer les congélateurs
          </UxBouton>
        </UxCarte>
      </UxSelonEcran>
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
      <UxCarte
        v-if="notifications"
        titre="Me prévenir"
        sous-titre="Le lundi à 18 h, les produits à finir en priorité. S’il n’y en a pas, vous ne recevez rien."
      >
        <template v-if="notifications === 'install'">
          <UxTexte>Sur iPhone, installez d’abord Givre pour recevoir les notifications.</UxTexte>
          <UxBouton
            icone="ecranAccueil"
            vers="/installer"
          >
            Installer Givre
          </UxBouton>
        </template>
        <UxTexte v-else-if="notifications === 'unsupported'">
          Ce navigateur ne peut pas recevoir de notifications.
        </UxTexte>
        <UxTexte v-else-if="publicKey === null">
          Les notifications ne sont pas encore en service.
        </UxTexte>
        <UxTexte v-else-if="notifications === 'blocked'">
          Les notifications de Givre sont bloquées sur cet appareil. Autorisez-les dans ses réglages, puis revenez ici.
        </UxTexte>
        <template v-else-if="notifications === 'on'">
          <UxTexte>Cet appareil reçoit les notifications.</UxTexte>
          <UxErreur :texte="disabling.errors.value.message" />
          <UxBouton
            variante="discret"
            :desactive="disabling.pending.value"
            @click="disabling.submit()"
          >
            Arrêter sur cet appareil
          </UxBouton>
        </template>
        <template v-else>
          <UxErreur :texte="enabling.errors.value.message" />
          <UxBouton
            icone="cloche"
            :desactive="!publicKey || enabling.pending.value"
            @click="enabling.submit()"
          >
            Recevoir les notifications
          </UxBouton>
        </template>
      </UxCarte>
      <UxCarte
        titre="Étiquettes"
        sous-titre="La planche A4 et l’imprimante thermique du foyer."
      >
        <UxBouton
          icone="imprimer"
          vers="/etiquettes"
        >
          Régler les formats
        </UxBouton>
      </UxCarte>
      <UxCarte
        v-if="!installed && notifications !== 'install'"
        titre="Application"
        sous-titre="Depuis l’écran d’accueil, Givre s’ouvre en un geste, même sans réseau."
      >
        <UxBouton
          icone="ecranAccueil"
          vers="/installer"
        >
          Installer Givre
        </UxBouton>
      </UxCarte>
    </UxColonnes>
  </UxEcran>
</template>
