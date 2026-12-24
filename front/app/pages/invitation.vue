<script setup lang="ts">
import { readInvitation, withInvitation } from '~/lib/invitation'

/** Page ouverte depuis le lien d'une invitation, avec ou sans compte. */
const route = useRoute()
const invitation = computed(() => readInvitation(route.hash))

const { account, load: loadAccount } = useAccount()
const { load: loadHousehold } = useHousehold()
const received = ref<ReceivedInvitation>()

const opening = useSubmission(async () => {
  received.value = undefined
  const [found] = await Promise.all([
    $fetch<ReceivedInvitation>('/api/invitations/preview', { method: 'POST', body: { token: route.hash.slice(1) } }),
    loadAccount(),
  ])
  received.value = found
})
const joining = useSubmission(async () => {
  await $fetch('/api/invitations/accept', { method: 'POST', body: { token: invitation.value } })
  await loadHousehold()
  await navigateTo('/', { replace: true })
})

// Un autre lien ouvert dans le même onglet ne change que la fin de l'adresse.
watch(() => route.fullPath, () => {
  if (route.path === '/invitation') opening.submit()
}, { immediate: true })
</script>

<template>
  <UxEcran disposition="moities">
    <template #entete>
      <UxEntete titre="Invitation" />
    </template>

    <UxTexte v-if="opening.pending.value">
      Ouverture de l’invitation…
    </UxTexte>
    <template v-else-if="received">
      <UxCarte :titre="`Rejoindre « ${received.householdName} »`">
        <UxTexte>{{ received.invitedBy }} vous invite à partager l’inventaire de ce foyer.</UxTexte>
      </UxCarte>
      <template v-if="account">
        <UxTexte niveau="discret">
          Vous êtes connecté avec {{ account.email }}.
        </UxTexte>
        <UxErreur :texte="joining.errors.value.message" />
        <UxBouton
          :desactive="joining.pending.value"
          @click="joining.submit"
        >
          Rejoindre le foyer
        </UxBouton>
      </template>
      <template v-else>
        <UxBouton :vers="withInvitation('/inscription', invitation)">
          Créer un compte
        </UxBouton>
        <UxBouton
          variante="secondaire"
          :vers="withInvitation('/connexion', invitation)"
        >
          J’ai déjà un compte
        </UxBouton>
      </template>
    </template>
    <template v-else>
      <UxErreur :texte="opening.errors.value.message || 'Ce lien est incomplet. Ouvrez-le depuis le message reçu.'" />
      <UxBouton
        variante="secondaire"
        @click="opening.submit"
      >
        Réessayer
      </UxBouton>
      <UxBouton
        variante="discret"
        vers="/"
      >
        Aller à l’accueil
      </UxBouton>
    </template>
  </UxEcran>
</template>
