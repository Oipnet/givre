<script setup lang="ts">
import { readInvitation, withInvitation } from '~/lib/invitation'

/** Présente si la personne vient du lien d'une invitation. */
const invitation = readInvitation(useRoute().hash)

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

    <UxLienEnvoye
      v-if="linkSent"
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
