<script setup lang="ts">
import { readLabelAddress } from '~/lib/labels'

/**
 * L'adresse du QR code d'une étiquette. Elle mène à la fiche du produit ; cette page ne s'affiche que si le code est abîmé.
 * Une étiquette est en majuscules (`/E/…`) : le routeur ne distingue pas la casse.
 */
definePageMeta({
  middleware: (to) => {
    const itemId = readLabelAddress(to.path)
    if (itemId) return navigateTo(labelledProduct(itemId), { replace: true })
  },
})
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="Étiquette"
        retour="/"
      />
    </template>
    <UxTexte>Cette adresse n’est pas celle d’une étiquette de Givre. Scannez de nouveau le code, bien en face.</UxTexte>
    <UxBouton vers="/">
      Aller à l’accueil
    </UxBouton>
  </UxEcran>
</template>
