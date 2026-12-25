<script setup lang="ts">
import { readInvitation, withInvitation } from '~/lib/invitation'

/** Présente si la personne vient du lien d'une invitation. */
const invitation = readInvitation(useRoute().hash)

/**
 * Sans invitation, le serveur peut refuser les inscriptions : autant le dire avant la saisie.
 * S'il ne répond pas, le formulaire s'affiche, et l'envoi dira ce qui ne va pas.
 */
const status = ref<RegistrationStatus | undefined>(invitation ? { open: true } : undefined)
onMounted(async () => {
  status.value ??= await $fetch<RegistrationStatus>('/api/auth/registration-status').catch(() => ({ open: true }))
})

const firstName = ref('')
const email = ref('')
const password = ref('')
const withPassword = ref(false)
const linkSent = ref(false)
const { error: pasteError, open: openPasted } = usePastedLink()

const { pending, errors, submit } = useSubmission(async () => {
  await $fetch('/api/auth/register', {
    method: 'POST',
    body: {
      firstName: firstName.value,
      email: email.value,
      invitation,
      ...(withPassword.value && { password: password.value }),
    },
  })
  linkSent.value = true
})
</script>

<template>
  <UxEcran disposition="moities">
    <template #entete>
      <UxEntete
        titre="Créer un compte"
        :retour="withInvitation('/connexion', invitation)"
      />
    </template>

    <UxTexte v-if="!status">
      Un instant…
    </UxTexte>
    <template v-else-if="!status.open">
      <UxTexte>Les comptes se créent sur invitation. Demandez un lien à une personne de votre foyer, puis ouvrez-le.</UxTexte>
      <UxBouton vers="/connexion">
        J’ai déjà un compte
      </UxBouton>
    </template>
    <UxLienEnvoye
      v-else-if="linkSent"
      :email="email"
      :erreur="pasteError"
      @recommencer="linkSent = false"
      @coller="openPasted"
    />
    <UxFormulaire
      v-else
      @valider="submit"
    >
      <UxChamp
        v-model="firstName"
        libelle="Votre prénom"
        aide="Les membres du foyer le verront."
        autocomplete="given-name"
        :erreur="errors.fields.firstName"
      />
      <UxChamp
        v-model="email"
        libelle="Votre email"
        type="email"
        autocomplete="username"
        :erreur="errors.fields.email"
      />
      <UxInterrupteur
        v-model="withPassword"
        libelle="Choisir un mot de passe"
        aide="Sinon, vous recevrez un lien à chaque connexion."
      />
      <UxChamp
        v-if="withPassword"
        v-model="password"
        libelle="Votre mot de passe"
        type="password"
        aide="Au moins 10 caractères."
        autocomplete="new-password"
        :erreur="errors.fields.password"
      />
      <UxErreur :texte="errors.message" />
      <UxBouton
        type="submit"
        :desactive="pending"
      >
        Créer mon compte
      </UxBouton>
    </UxFormulaire>
  </UxEcran>
</template>
