<script setup lang="ts">
import { weeklyChecks } from '~/lib/check'
import { deadline, stockLines } from '~/lib/stock'
import { countUnits, summarizeWeek } from '~/lib/week'

/** Ce qui est entré, sorti et ce qui vieillit, pour décider des prochains repas. */
definePageMeta({ middleware: 'household' })

/** Au-delà, la liste complète est sur l'accueil. */
const MAX_SOON = 5

const { household } = useHousehold()
const { items, load } = useItems()
const { data, store } = useLocal()

const loading = useSubmission(load)
onMounted(() => household.value && loading.submit())

// L'appareil garde tous les mouvements récents : la page marche sans réseau, et suit chaque synchronisation.
const movements = shallowRef<Movement[]>()
watch(data, async () => {
  if (items.value) movements.value = await store.movements(Infinity)
}, { immediate: true })

const week = computed(() => movements.value && summarizeWeek(movements.value, items.value ?? []))
const soon = computed(() => stockLines(items.value ?? [])
  .map(({ name, bestBefore }) => ({ nom: name, echeance: deadline(bestBefore) }))
  .filter(({ echeance }) => echeance.etat !== 'bon'))
const toCheck = computed(() => weeklyChecks(items.value ?? []))
</script>

<template>
  <UxEcran disposition="large">
    <template #entete>
      <UxEntete
        :titre="week?.titre ?? 'La semaine'"
        retour="/"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <template v-if="week">
      <UxChiffres
        :chiffres="[
          { valeur: countUnits(week.entrees), libelle: 'entrés' },
          { valeur: countUnits(week.sorties), libelle: 'sortis' },
        ]"
      />
      <UxColonnes>
        <UxCarte titre="À finir en premier">
          <UxListe
            :lignes="soon.slice(0, MAX_SOON)"
            vide="Rien d’urgent."
          />
          <UxBouton
            v-if="soon.length > MAX_SOON"
            variante="discret"
            :vers="{ path: '/', query: { q: '', filtre: 'soon' } }"
          >
            Voir les {{ soon.length }}
          </UxBouton>
        </UxCarte>
        <UxCarte titre="À vérifier">
          <UxListe
            :lignes="toCheck.map(({ name, quantity }) => ({ nom: name, quantite: quantity }))"
            vide="C’est à jour."
          />
          <UxBouton
            v-if="toCheck.length"
            vers="/verification"
          >
            {{ toCheck.length > 1 ? `Vérifier ${toCheck.length} produits` : 'Vérifier un produit' }}
          </UxBouton>
        </UxCarte>
        <UxCarte titre="Rangés cette semaine">
          <UxListe
            :lignes="week.entrees"
            vide="Rien n’est entré."
          />
        </UxCarte>
        <UxCarte titre="Sortis cette semaine">
          <UxListe
            :lignes="week.sorties"
            vide="Rien n’est sorti."
          />
        </UxCarte>
      </UxColonnes>
    </template>
  </UxEcran>
</template>
