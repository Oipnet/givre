<script setup lang="ts">
import { afterLogin, readLoginLink, withInvitation } from '~/lib/invitation'

/** Page ouverte depuis l'email. Le jeton est après le « # », que le navigateur n'envoie à aucun serveur. */
const { token, invitation } = readLoginLink(useRoute().hash)

const { pending, errors, submit } = useSubmission(async () => {
  await $fetch('/api/auth/magic-login', { method: 'POST', body: { token } })
  await navigateTo(afterLogin(invitation), { replace: true })
})

onMounted(submit)
</script>

<template>
  <UxEcran disposition="moities">
    <template #entete>
      <UxEntete titre="Connexion" />
    </template>

    <UxTexte v-if="pending">
      Connexion en cours…
    </UxTexte>
    <template v-else>
      <UxErreur :texte="errors.message || errors.fields.token" />
      <UxBouton :vers="withInvitation('/connexion', invitation)">
        Demander un autre lien
      </UxBouton>
    </template>
  </UxEcran>
</template>
