<script setup lang="ts">
import type { MealFailure } from '~/composables/useMeals'
import { areFresh, describeAge, describePeople, MAX_PEOPLE, mealExits, urgentUses, wishNames } from '~/lib/meals'
import { deadline } from '~/lib/stock'

/**
 * Des idées de repas avec ce qui reste, ou l'une d'elles, à cuisiner puis à sortir du stock.
 * Les idées du jour se remontrent sans rien demander ; sans réseau, les dernières reçues restent lisibles.
 * Une page sur téléphone, un UxVolet à côté du stock sur grand écran.
 */
const { idee = '' } = defineProps<{
  /** L'identifiant d'une idée. Sans lui, la liste. */
  idee?: string
}>()

const emit = defineEmits<{
  /** Une idée, ou la liste si l'identifiant est vide. */
  choisir: [idee: string]
  /** Les produits sont sortis, ou la personne renonce. */
  fini: []
}>()

const ECHEC: Record<Exclude<MealFailure, 'offline'>, string> = {
  limited: 'Beaucoup d’idées en peu de temps. Réessayez dans quelques minutes.',
  unavailable: 'La recherche d’idées ne répond pas. Réessayez plus tard.',
}

const dansVolet = inject(UX_VOLET, undefined) !== undefined

const { household } = useHousehold()
const { freezers } = useFreezers()
const { items, load } = useItems()
const { connection, sync } = useSync()
const { products, kept, ideas, people, find, keep, cook } = useMeals()

const { addAll, isListed } = useShopping()

const wish = ref<Wish>('any')
const asking = ref(false)
const failure = ref<MealFailure>()
/** Change à chaque demande : la réponse d'une demande abandonnée ne revient pas. */
let attempt = 0

const offline = computed(() => connection.value === 'offline')
const envies = Object.entries(wishNames).map(([valeur, libelle]) => ({ valeur: valeur as Wish, libelle }))

async function ask() {
  const current = ++attempt
  asking.value = true
  failure.value = undefined
  const answer = await find(wish.value)
  if (current !== attempt) return
  if (typeof answer === 'string') failure.value = answer
  else await keep(answer)
  asking.value = false
}

function cancel() {
  attempt++
  asking.value = false
  wish.value = kept.value?.wish ?? 'any'
  if (!ideas.value.length) emit('fini')
}

function changeWish(next: Wish) {
  wish.value = next
  void ask()
}

const ready = ref(false)
const loading = useSubmission(load)
onMounted(async () => {
  if (household.value) {
    await loading.submit()
    // La copie de l'appareil est vide : un autre téléphone vient peut-être de ranger quelque chose.
    if (items.value && !products.value.length) await sync().catch(() => {})
  }
  // Une idée déjà cuisinée, ou dont un produit n'est plus là : il reste les autres.
  if (idee && !ideas.value.some(({ id }) => id === idee)) emit('choisir', '')
  wish.value = kept.value?.wish ?? 'any'
  const enough = ideas.value.length > 0 && kept.value !== undefined && (idee !== '' || offline.value || areFresh(kept.value))
  if (!enough && products.value.length) void ask()
  ready.value = true
})
onBeforeUnmount(() => attempt++)

const urgent = computed(() => products.value
  .map(({ name, bestBefore }) => ({ nom: name, echeance: deadline(bestBefore) }))
  .filter(({ echeance }) => echeance.etat !== 'bon')
  .slice(0, 3))

const idea = computed(() => ideas.value.find(({ id }) => id === idee))
const chosen = ref<Record<string, number>>({})
watch(() => idee, () => {
  chosen.value = {}
})
const exits = computed(() => idea.value ? mealExits(idea.value, products.value, freezers.value ?? [], people.value, chosen.value) : [])
const total = computed(() => exits.value.reduce((sum, { quantity }) => sum + quantity, 0))

const leaving = useSubmission(async () => {
  if (!idea.value) return false
  void cook(idea.value, exits.value)
  emit('fini')
}, { once: true })

const age = computed(() => offline.value && kept.value ? `Hors ligne, ${describeAge(kept.value.at)}` : '')
</script>

<template>
  <UxAttente
    v-if="asking"
    titre="Je cherche des idées avec"
    :produits="urgent"
    :suite="urgent.length ? 'et le reste du congélateur.' : 'ce qu’il y a au congélateur.'"
    note="Quelques secondes suffisent."
    @fermer="cancel"
  />

  <UxEcran v-else-if="idea">
    <template #entete>
      <UxEntete
        :titre="idea.name"
        :sous-titre="`${idea.minutes} min, pour ${describePeople(people)}`"
        retour="/repas"
      />
    </template>
    <UxTexte niveau="section">
      Du congélateur
    </UxTexte>
    <UxCarte>
      <UxLigneQuantite
        v-for="exit in exits"
        :key="exit.name"
        :model-value="exit.quantity"
        :nom="exit.name"
        :detail="exit.detail"
        :echeance="exit.deadline"
        :max="exit.stock"
        @update:model-value="chosen[exit.name] = $event"
      />
    </UxCarte>
    <UxRecette
      :extras="idea.extras"
      :etapes="idea.steps"
      :sur-liste="idea.extras.every(isListed)"
      @acheter="addAll(idea.extras, `Pour : ${idea.name}`)"
    />
    <template #pied>
      <UxPile espace="serre">
        <UxBouton
          :desactive="!total || leaving.pending.value"
          @click="leaving.submit()"
        >
          {{ total ? `Sortir ${total} du stock` : 'Rien à sortir du stock' }}
        </UxBouton>
        <UxBouton
          v-if="dansVolet"
          variante="discret"
          icone="retour"
          @click="emit('choisir', '')"
        >
          Toutes les idées
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>

  <UxEcran v-else>
    <template #entete>
      <UxEntete
        titre="Idées de repas"
        :sous-titre="age ? dansVolet ? age : undefined : 'D’abord ce qui est à finir.'"
        retour="/"
      >
        <UxEtatReseau :texte="age" />
      </UxEntete>
    </template>
    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <template v-if="ready && items">
      <UxTexte v-if="!products.length">
        Il n’y a rien en stock pour l’instant.
      </UxTexte>
      <template v-else>
        <UxErreur
          v-if="failure && failure !== 'offline'"
          :texte="ECHEC[failure]"
        />
        <UxCarteRepas
          v-for="(proposition, index) in ideas"
          :key="proposition.id"
          :nom="proposition.name"
          :minutes="proposition.minutes"
          :echeances="urgentUses(proposition, products)"
          :principale="index === 0"
          @ouvrir="emit('choisir', proposition.id)"
        />
        <UxTexte v-if="!ideas.length && !failure && !offline">
          Pas d’idée avec ce qu’il reste. Essayez une autre envie.
        </UxTexte>
        <UxCarte titre="Pour combien&nbsp;?">
          <template #action>
            <UxQuantite
              v-model="people"
              libelle="Personnes"
              :max="MAX_PEOPLE"
            />
          </template>
        </UxCarte>
        <UxFiltres
          v-if="!offline"
          :model-value="wish"
          libelle="Envies"
          :options="envies"
          @update:model-value="changeWish"
        />
      </template>
    </template>
    <template
      v-if="ready && products.length"
      #pied
    >
      <UxTexte
        v-if="offline"
        niveau="discret"
        centre
      >
        Il faut du réseau pour en demander d’autres.
      </UxTexte>
      <UxBouton
        v-else
        @click="ask"
      >
        {{ failure ? 'Réessayer' : 'D’autres idées' }}
      </UxBouton>
    </template>
  </UxEcran>
</template>
