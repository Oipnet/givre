<script setup lang="ts">
import { describeUnsent } from '~/lib/local'
import { afterLogin, readInvitation, withInvitation } from '~/lib/invitation'
import { takeReturnAddress } from '~/lib/return-address'

/** Présente si la personne vient du lien d'une invitation. */
const invitation = readInvitation(useRoute().hash)

const { signedIn } = useAccount()
const { waiting } = useSync()
const { data } = useLocal()
const unsent = computed(() => describeUnsent(waiting.value, data.value.sentences.length, data.value.photos.length))

const email = ref('')
const password = ref('')
const withPassword = ref(false)
const linkSent = ref(false)
const { error: pasteError, open: openPasted } = usePastedLink()

const { pending, errors, submit } = useSubmission(async () => {
  if (withPassword.value) {
    await $fetch('/api/auth/login', { method: 'POST', body: { email: email.value, password: password.value } })
    await signedIn()
    await navigateTo(afterLogin(invitation, takeReturnAddress(localStorage)), { replace: true })
  }
  else {
    await $fetch('/api/auth/magic-link', { method: 'POST', body: { email: email.value, invitation } })
    linkSent.value = true
  }
})

function toggleMethod() {
  withPassword.value = !withPassword.value
  errors.value = { fields: {}, message: '' }
}
</script>

<template>
  <UxEcran disposition="moities">
    <template #entete>
      <UxCouverture
        titre="Givre"
        sous-titre="Sachez ce qu’il reste sans ouvrir la porte."
      />
    </template>

    <UxTexte v-if="unsent">
      {{ unsent }} en attente sur cet appareil. Reconnectez-vous avec le même compte pour ne rien perdre.
    </UxTexte>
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
        v-model="email"
        libelle="Votre email"
        type="email"
        autocomplete="username"
        :erreur="errors.fields.email"
      />
      <UxChamp
        v-if="withPassword"
        v-model="password"
        libelle="Votre mot de passe"
        type="password"
        autocomplete="current-password"
        :erreur="errors.fields.password"
      />
      <UxErreur :texte="errors.message" />
      <UxPile espace="serre">
        <UxBouton
          type="submit"
          :desactive="pending"
        >
          {{ withPassword ? 'Se connecter' : 'Recevoir un lien de connexion' }}
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="toggleMethod"
        >
          {{ withPassword ? 'Recevoir un lien par email' : 'Utiliser un mot de passe' }}
        </UxBouton>
        <UxBouton
          variante="discret"
          :vers="withInvitation('/inscription', invitation)"
        >
          Créer un compte
        </UxBouton>
      </UxPile>
    </UxFormulaire>
  </UxEcran>
</template>
