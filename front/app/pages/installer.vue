<script setup lang="ts">
/** Ouverte à tous : sur iPhone, mieux vaut installer Givre avant de se connecter. */
const { installed, canInstall, install } = useInstallation()
const iphone = isIphoneBrowser()

const IPHONE = [
  { icone: 'partager', titre: 'Dans Safari, touchez Partager', detail: 'Il est parfois dans le menu «\u00A0…\u00A0», à côté de l’adresse.' },
  { icone: 'plus', titre: 'Choisissez «\u00A0Sur l’écran d’accueil\u00A0», puis «\u00A0Ajouter\u00A0»', detail: 'Faites défiler la liste si vous ne le voyez pas.' },
  { icone: 'ecranAccueil', titre: 'Ouvrez Givre depuis sa nouvelle icône', detail: 'Elle vous demandera de vous connecter une fois.' },
  { icone: 'cloche', titre: 'Dans «\u00A0Notre foyer\u00A0», activez les notifications', detail: 'L’iPhone n’en envoie qu’aux applis installées.' },
] as const

const AUTRES = [
  { icone: 'menu', titre: 'Ouvrez le menu du navigateur', detail: 'Sur ordinateur, l’icône est parfois dans la barre d’adresse.' },
  { icone: 'ecranAccueil', titre: 'Choisissez «\u00A0Installer\u00A0» ou «\u00A0Ajouter à l’écran d’accueil\u00A0»' },
] as const
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="Mettez Givre sur l’écran d’accueil"
        sous-titre="Elle s’ouvre alors comme une appli, même sans réseau."
        retour="/foyer"
      />
    </template>

    <UxCarte
      v-if="installed"
      titre="C’est fait"
      sous-titre="Givre est installée sur cet appareil."
    />
    <UxEtapes
      v-else-if="iphone"
      :etapes="[...IPHONE]"
    />
    <template v-else>
      <UxBouton
        v-if="canInstall"
        icone="ecranAccueil"
        @click="install"
      >
        Installer Givre
      </UxBouton>
      <template v-else>
        <UxTexte niveau="section">
          Sur Android ou sur ordinateur
        </UxTexte>
        <UxEtapes :etapes="[...AUTRES]" />
      </template>
      <UxTexte niveau="section">
        Sur iPhone
      </UxTexte>
      <UxEtapes :etapes="[...IPHONE]" />
    </template>
  </UxEcran>
</template>
