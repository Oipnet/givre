<script setup lang="ts">
import { longDate } from '~/lib/dates'
import type { Draft, DraftErrors } from '~/lib/draft'
import { draftBestBefore, ITEM_NAME_MAX_LENGTH, MAX_QUANTITY } from '~/lib/draft'
import { placeName } from '~/lib/suggestions'

/** Un produit vu sur une photo, à vérifier avant de le ranger. `ouvert` montre tous ses champs. */
const { description, inconnu, dejaLa } = defineProps<{
  /** Ce que montre la photo, comme « Sachet blanc, sans étiquette ». */
  description: string
  /** Vrai si la photo ne dit pas ce que c'est : la carte demande son nom. */
  inconnu?: boolean
  /** Ce qu'il en reste déjà, dans tous les tiroirs. */
  dejaLa: number
  congelateurs: readonly Freezer[]
  erreurs: DraftErrors
}>()

const article = defineModel<Draft>({ required: true })
const ouvert = defineModel<boolean>('ouvert')

/** Le nom est écrit à la main : la catégorie et la place en dépendent. */
const emit = defineEmits<{ nommer: [nom: string] }>()

const nomme = computed(() => article.value.name.trim() !== '')
const note = computed(() => {
  if (!nomme.value) return 'Sans nom, il ne sera pas rangé.'
  if (!article.value.quantity) return 'Ne sera pas rangé.'
  const limite = draftBestBefore(article.value)
  return [limite && `Avant le ${longDate(limite)}.`, dejaLa > 0 && `Il y en a déjà ${dejaLa}.`].filter(Boolean).join(' ')
})
const titre = computed(() => inconnu ? description || 'Produit à préciser' : article.value.name || 'Produit sans nom')
</script>

<template>
  <UxCarte :titre="titre">
    <template #action>
      <UxQuantite
        v-model="article.quantity"
        :libelle="titre"
        :min="0"
        :max="MAX_QUANTITY"
      />
    </template>
    <input
      v-if="inconnu"
      :value="article.name"
      type="text"
      autocomplete="off"
      enterkeyhint="done"
      :aria-label="`Nom : ${titre}`"
      placeholder="Qu’est-ce que c’est ?"
      :maxlength="ITEM_NAME_MAX_LENGTH"
      class="h-15 w-full rounded-2xl border-2 border-trait bg-fond px-4 text-lg font-medium text-encre placeholder:text-discret"
      :class="UX_FOCUS"
      @input="emit('nommer', ($event.target as HTMLInputElement).value)"
      @keydown.enter="($event.target as HTMLInputElement).blur()"
    >
    <div class="flex items-center gap-2">
      <div class="min-w-0 flex-1">
        <p
          v-if="nomme"
          class="text-lg"
        >
          {{ placeName(congelateurs, article.compartmentId) ?? 'Aucun emplacement' }}
        </p>
        <p class="text-discret">
          {{ note }}
        </p>
      </div>
      <UxBoutonIcone
        v-if="nomme"
        :icone="ouvert ? 'monter' : 'modifier'"
        :libelle="`${ouvert ? 'Replier' : 'Modifier'} ${article.name}`"
        @click="ouvert = !ouvert"
      />
    </div>
    <UxFormulaire
      v-if="ouvert"
      @valider="ouvert = false"
    >
      <UxChampsArticle
        v-model="article"
        :congelateurs="congelateurs"
        :erreurs="erreurs"
      />
    </UxFormulaire>
  </UxCarte>
</template>
