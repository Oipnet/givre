<script setup lang="ts">
/** Provisoire : l'inventaire du foyer prend cette place avec les stories #4 et #11. */
const { account, logout } = useAccount()
const { pending, errors, submit } = useSubmission(logout)
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete titre="Givre">
        <template #actions>
          <UxBoutonIcone
            icone="foyer"
            libelle="Notre foyer"
            variante="entete"
            vers="/foyer"
          />
        </template>
      </UxEntete>
    </template>

    <template v-if="account">
      <UxTexte niveau="section">
        Bonjour {{ account.firstName }}
      </UxTexte>
      <UxTexte>Votre compte : {{ account.email }}</UxTexte>
    </template>
    <UxErreur
      v-else
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="errors.message" />
    <UxBouton
      variante="secondaire"
      :desactive="pending"
      @click="submit"
    >
      Se déconnecter
    </UxBouton>
  </UxEcran>
</template>
