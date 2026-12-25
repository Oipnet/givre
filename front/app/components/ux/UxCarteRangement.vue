<script setup lang="ts">
import { categoryNames } from '~/lib/categories'
import { longDate } from '~/lib/dates'
import type { Draft, DraftErrors } from '~/lib/draft'
import { draftBestBefore, MAX_QUANTITY } from '~/lib/draft'
import { placeName } from '~/lib/suggestions'

/** Un produit à ranger, parmi d'autres. `ouverte` montre tous ses champs. */
const { congelateurs } = defineProps<{
  congelateurs: readonly Freezer[]
  erreurs: DraftErrors
}>()

const article = defineModel<Draft>({ required: true })
const ouverte = defineModel<boolean>('ouverte')

const emit = defineEmits<{ retirer: [] }>()

const limite = computed(() => draftBestBefore(article.value))
</script>

<template>
  <UxCarte
    :titre="article.name || 'Nouveau produit'"
    :sous-titre="categoryNames[article.category]"
  >
    <template #action>
      <UxQuantite
        v-model="article.quantity"
        :libelle="article.name || 'Nouveau produit'"
        :max="MAX_QUANTITY"
      />
    </template>
    <div>
      <p class="text-lg">
        {{ placeName(congelateurs, article.compartmentId) ?? 'Aucun emplacement' }}
      </p>
      <p
        v-if="limite"
        class="text-discret"
      >
        À finir avant le {{ longDate(limite) }}
      </p>
    </div>
    <UxFormulaire
      v-if="ouverte"
      @valider="ouverte = false"
    >
      <UxChampsArticle
        v-model="article"
        :congelateurs="congelateurs"
        :erreurs="erreurs"
      />
    </UxFormulaire>
    <UxPile sens="grille">
      <UxBouton
        variante="discret"
        @click="emit('retirer')"
      >
        Retirer
      </UxBouton>
      <UxBouton
        variante="discret"
        @click="ouverte = !ouverte"
      >
        {{ ouverte ? 'Replier' : 'Modifier' }}
      </UxBouton>
    </UxPile>
  </UxCarte>
</template>
