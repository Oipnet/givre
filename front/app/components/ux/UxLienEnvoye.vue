<script setup lang="ts">
/** Dit d'aller lire l'email. Le texte est le même que l'adresse ait un compte ou non. */
defineProps<{
  email: string
  /** Affichée sous le lien collé. */
  erreur?: string
}>()

const emit = defineEmits<{
  recommencer: []
  /** Le texte collé, dans Givre installée sur un iPhone : l'email y ouvre Safari, pas l'appli. */
  coller: [texte: string]
}>()

const installee = isIphoneApp()
const colle = ref('')
</script>

<template>
  <div class="flex flex-col gap-3.5">
    <div role="status">
      <UxCarte titre="Regardez vos emails">
        <p class="text-lg wrap-break-word">
          Un message est parti à <strong class="font-semibold">{{ email }}</strong>. Le lien qu’il contient sert une seule fois et expire dans 15 minutes.
        </p>
        <p class="text-discret">
          Rien reçu ? Regardez dans les courriers indésirables.
        </p>
      </UxCarte>
    </div>
    <UxFormulaire
      v-if="installee"
      @valider="emit('coller', colle)"
    >
      <UxChamp
        v-model="colle"
        libelle="Lien reçu"
        aide="Touchez le lien de l’email, copiez-le depuis la page qui s’ouvre, puis revenez le coller ici."
        autocomplete="off"
        :erreur="erreur"
      />
      <UxBouton type="submit">
        Se connecter
      </UxBouton>
    </UxFormulaire>
    <UxBouton
      variante="discret"
      @click="emit('recommencer')"
    >
      Corriger l’adresse ou recommencer
    </UxBouton>
  </div>
</template>
