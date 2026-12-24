<script setup lang="ts">
/** Dit d'aller lire l'email. Le texte est le même que l'adresse ait un compte ou non. */
defineProps<{ email: string }>()

const emit = defineEmits<{ recommencer: [] }>()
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
    <UxBouton
      variante="discret"
      @click="emit('recommencer')"
    >
      Corriger l’adresse ou recommencer
    </UxBouton>
  </div>
</template>
