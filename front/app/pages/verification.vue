<script setup lang="ts">
import { MAX_QUANTITY } from '~/lib/draft'
import { placeName } from '~/lib/suggestions'

/** Cinq produits par semaine à vérifier devant le congélateur, pour corriger les sorties que personne n'a notées. */
definePageMeta({ middleware: 'household' })

const { household } = useHousehold()
const { freezers } = useFreezers()
const { items, load } = useItems()
const { line, reason, total, answers, hasMore, pin, answer, goBack, askMore } = useCheck()

const loading = useSubmission(load)
onMounted(() => household.value && loading.submit())

const saving = useSubmission((action: () => Promise<void>) => action())

/** La quantité comptée, le temps de répondre « Il en reste… ». */
const counted = ref<number>()

function count() {
  if (!line.value) return
  pin()
  counted.value = Math.max(1, line.value.quantity - 1)
}

/** Le produit suivant prend la place du précédent : un double appui répondrait aussi pour lui, sans qu'on l'ait lu. */
const SETTLING = 400
const settling = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
onUnmounted(() => clearTimeout(timer))

function reply(quantity: number) {
  settling.value = true
  clearTimeout(timer)
  timer = setTimeout(() => {
    settling.value = false
  }, SETTLING)
  counted.value = undefined
  return saving.submit(() => answer(quantity))
}

const place = computed(() => placeName(freezers.value ?? [], line.value?.compartmentId))
const hasStock = computed(() => items.value?.some(({ quantity }) => quantity > 0))
const subtitle = computed(() => {
  if (!line.value) return undefined
  return total.value > 1 ? `${total.value} produits à vérifier, une minute devant la porte ouverte.` : 'Un produit à vérifier.'
})
</script>

<template>
  <UxEcran>
    <template #entete>
      <UxEntete
        titre="Toujours là ?"
        :sous-titre="subtitle"
        retour="/"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message || saving.errors.value.message" />
    <template v-if="line">
      <UxProgression
        :etape="answers.length + 1"
        :total="total"
      />
      <UxProduitAVerifier
        :nom="line.name"
        :quantite="line.quantity"
        :lieu="place"
        :raison="reason"
      />
    </template>
    <template v-else-if="items">
      <UxTexte niveau="section">
        {{ hasStock || answers.length ? 'C’est à jour.' : 'Il n’y a rien à vérifier.' }}
      </UxTexte>
      <UxListe
        v-if="answers.length"
        :lignes="answers.map(({ texte }) => ({ nom: texte }))"
      />
      <UxTexte v-else-if="hasStock">
        Les produits de la semaine sont déjà vérifiés.
      </UxTexte>
    </template>

    <template
      v-if="items"
      #pied
    >
      <UxPile v-if="line && counted !== undefined">
        <UxCarte titre="Combien en reste-t-il ?">
          <template #action>
            <UxQuantite
              v-model="counted"
              :libelle="line.name"
              :min="0"
              :max="Math.max(MAX_QUANTITY, line.quantity)"
            />
          </template>
        </UxCarte>
        <UxBouton
          :desactive="saving.pending.value"
          @click="reply(counted)"
        >
          Valider
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="counted = undefined"
        >
          Annuler
        </UxBouton>
      </UxPile>
      <UxPile
        v-else-if="line"
        :gelee="settling"
      >
        <UxPile sens="grille">
          <UxBouton
            variante="secondaire"
            grand
            :desactive="saving.pending.value"
            @click="reply(0)"
          >
            Non
          </UxBouton>
          <UxBouton
            grand
            :desactive="saving.pending.value"
            @click="reply(line.quantity)"
          >
            Oui
          </UxBouton>
        </UxPile>
        <UxBouton
          variante="secondaire"
          :desactive="saving.pending.value"
          @click="count"
        >
          Il en reste…
        </UxBouton>
        <UxBouton
          v-if="answers.length"
          variante="discret"
          :desactive="saving.pending.value"
          @click="saving.submit(goBack)"
        >
          Revenir au précédent
        </UxBouton>
      </UxPile>
      <UxPile v-else>
        <UxBouton vers="/resume">
          Voir le résumé
        </UxBouton>
        <UxBouton
          v-if="hasMore"
          variante="secondaire"
          @click="askMore"
        >
          En vérifier d’autres
        </UxBouton>
        <UxBouton
          v-if="answers.length"
          variante="discret"
          :desactive="saving.pending.value"
          @click="saving.submit(goBack)"
        >
          Revenir au précédent
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
