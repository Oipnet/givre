<script setup lang="ts">
/** Page ouverte depuis l'email. Le jeton est après le « # », que le navigateur n'envoie à aucun serveur. */
const token = useRoute().hash.slice(1)

const { pending, errors, submit } = useSubmission(async () => {
  await $fetch('/api/auth/magic-login', { method: 'POST', body: { token } })
  await navigateTo('/', { replace: true })
})

onMounted(submit)
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete titre="Connexion" />
    </template>

    <UxTexte v-if="pending">
      Connexion en cours…
    </UxTexte>
    <template v-else>
      <UxErreur :texte="errors.message || errors.fields.token" />
      <UxBouton vers="/connexion">
        Demander un autre lien
      </UxBouton>
    </template>
  </UxEcran>
</template>
