<script setup lang="ts">
import { afterLogin, readLoginLink, withInvitation } from '~/lib/invitation'
import { takeReturnAddress } from '~/lib/return-address'

/** Page ouverte depuis l'email. Le jeton est après le « # », que le navigateur n'envoie à aucun serveur. */
const { token, invitation } = readLoginLink(useRoute().hash)

const { signedIn } = useAccount()
const { pending, errors, submit } = useSubmission(async () => {
  await $fetch('/api/auth/magic-login', { method: 'POST', body: { token } })
  await signedIn()
  await navigateTo(afterLogin(invitation, takeReturnAddress(localStorage)), { replace: true })
})

/**
 * Sur iPhone, l'email s'ouvre dans le navigateur, dont la connexion n'est pas celle de l'appli installée.
 * Le lien ne sert qu'une fois : la personne choisit où l'utiliser.
 */
const choosing = ref(isIphoneBrowser())
const link = window.location.href

function continueHere() {
  choosing.value = false
  return submit()
}

onMounted(() => choosing.value || submit())
</script>

<template>
  <UxEcran disposition="moities">
    <template #entete>
      <UxEntete titre="Connexion" />
    </template>

    <template v-if="choosing">
      <UxBouton @click="continueHere">
        Continuer dans ce navigateur
      </UxBouton>
      <UxCarte
        titre="Givre est sur l’écran d’accueil ?"
        sous-titre="Copiez ce lien, ouvrez Givre depuis son icône, puis collez-le."
      >
        <UxPartage
          libelle="Lien de connexion"
          :lien="link"
        />
      </UxCarte>
    </template>
    <UxTexte v-else-if="pending">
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
