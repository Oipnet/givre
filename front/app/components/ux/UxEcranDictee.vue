<script setup lang="ts">
import type { DictationFailure } from '~/composables/useDictation'
import type { DictatedExit, SavedSentence } from '~/lib/dictation'
import { chooseExit, exitLots, planExits, SENTENCE_MAX_LENGTH, toDraft, toExit } from '~/lib/dictation'
import type { Draft } from '~/lib/draft'
import { draftErrors, newDraft } from '~/lib/draft'
import { describeProduct } from '~/lib/suggestions'
import { uuidv7 } from '~/lib/uuid'

/**
 * Dicter ou écrire une phrase, vérifier les produits que Claude y a trouvés, puis tout ranger et sortir d'un geste.
 * Sans réseau, la phrase est gardée par l'appareil et attend sur l'accueil.
 * Une page sur téléphone, un UxVolet à côté du stock sur grand écran.
 */
const { phrase = '' } = defineProps<{
  /** L'identifiant d'une phrase gardée. Sans lui, l'écoute commence tout de suite. */
  phrase?: string
}>()

/** Tout est rangé, la phrase est gardée, ou la personne renonce. */
const emit = defineEmits<{ fini: [] }>()

const MICRO: Record<SpeechFailure, string> = {
  unsupported: 'Ce navigateur ne reconnaît pas la voix. Écrivez la phrase, ou dictez-la avec le micro de votre clavier.',
  insecure: 'Le micro ne marche qu’à une adresse sécurisée, en https. Écrivez la phrase, ou dictez-la avec le micro de votre clavier.',
  refused: 'Givre n’a pas accès au micro. Autorisez-le pour ce site dans les réglages du navigateur, ou écrivez la phrase.',
  offline: 'La reconnaissance de la voix demande du réseau. Écrivez la phrase : Givre la garde et l’analysera au retour du réseau.',
  silent: 'Je n’ai rien entendu. Réessayez, ou écrivez la phrase.',
  broken: 'Le micro ne s’ouvre pas. Une autre appli l’utilise peut-être. Écrivez la phrase.',
}
const ANALYSE: Record<Exclude<DictationFailure, 'offline'>, string> = {
  unreadable: 'Givre n’a pas compris cette phrase. Saisissez ses produits, ou corrigez-la.',
  limited: 'Beaucoup de phrases en peu de temps. Saisissez les produits, ou réessayez dans quelques minutes.',
  unavailable: 'L’analyse des phrases ne répond pas. Saisissez les produits, ou réessayez plus tard.',
}

const { household } = useHousehold()
const { freezers } = useFreezers()
const { items, load } = useItems()
const { sentences, understand, keep, remove, settle } = useDictation()

const step = ref<'listen' | 'read' | 'write' | 'check'>(phrase ? 'write' : 'listen')
const text = ref('')
const micFailure = ref<SpeechFailure>()
const failure = ref<DictationFailure>()

const entries = ref<{ draft: Draft, open: boolean }[]>([])
const exits = ref<DictatedExit[]>([])
const stock = computed(() => ({ items: items.value ?? [], freezers: freezers.value ?? [] }))

let listening: ReturnType<typeof listen> | undefined
/** Change à chaque étape : une écoute ou une analyse abandonnée ne revient pas. */
let attempt = 0

function goTo(next: typeof step.value) {
  attempt++
  listening?.cancel()
  listening = undefined
  step.value = next
}

function startListening() {
  goTo('listen')
  const previous = text.value
  text.value = ''
  micFailure.value = undefined
  failure.value = undefined
  listening = listen({
    onText: (heard) => {
      text.value = heard
    },
    onEnd: (heard, problem) => {
      if (heard) return analyse()
      text.value = previous
      micFailure.value = problem
      goTo('write')
    },
  })
}

function write() {
  micFailure.value = undefined
  goTo('write')
}

/** L'appareil a presque toujours une copie des articles. Sinon, il faut l'attendre pour les reconnaître. */
const loading = useSubmission(load)
const loaded = household.value ? loading.submit() : undefined

async function analyse() {
  const sentence = text.value.trim().slice(0, SENTENCE_MAX_LENGTH)
  if (!sentence) return
  text.value = sentence
  goTo('read')
  const current = attempt
  const [answer] = await Promise.all([understand(sentence), loaded])
  if (current !== attempt) return
  if (answer === 'offline') {
    await keep(phrase || uuidv7(), sentence)
    emit('fini')
  }
  else {
    check(answer)
  }
}

function check(answer: DictatedProduct[] | Exclude<DictationFailure, 'offline'>) {
  goTo('check')
  failure.value = Array.isArray(answer) ? undefined : answer
  const products = Array.isArray(answer) ? answer : []
  entries.value = products.filter(({ action }) => action === 'entry').map(product => ({ draft: toDraft(product, stock.value), open: false }))
  // Ce qui ne sortira pas se voit d'abord : plus bas, le bouton serait touché sans l'avoir lu.
  exits.value = products.filter(({ action }) => action === 'exit').map(product => toExit(product, stock.value))
    .sort((a, b) => Number(a.name !== '') - Number(b.name !== ''))
  if (failure.value) addBlank()
}

function addBlank() {
  entries.value.push({ draft: { ...newDraft(describeProduct('', stock.value)), name: '' }, open: true })
}

async function resume({ text: kept, products, failed }: SavedSentence) {
  text.value = kept
  if (!products && !failed) return
  await loaded
  check(products ?? 'unreadable')
}

onMounted(() => {
  const kept = sentences.value.find(({ id }) => id === phrase)
  if (kept) void resume(kept)
  // Une phrase déjà rangée ou supprimée : il n'y a plus rien à montrer.
  else if (phrase) emit('fini')
  else startListening()
})
onBeforeUnmount(() => goTo('write'))

const plans = computed(() => planExits(exits.value, stock.value))
const lotsOf = (index: number) => (plans.value[index] ?? []).flatMap(({ itemId, quantity }) => {
  const item = stock.value.items.find(({ id }) => id === itemId)
  return item ? [{ item, quantity }] : []
})
const stockOf = (exit: DictatedExit) => exitLots(exit, stock.value).reduce((total, { quantity }) => total + quantity, 0)
const leaving = computed(() => exits.value.flatMap(({ name }, index) => {
  const plan = plans.value[index] ?? []
  return plan.length ? [{ name, plan }] : []
}))

const checked = ref(false)
const errors = computed(() => entries.value.map(({ draft }) => checked.value ? draftErrors(draft) : {}))
const isWrong = (index: number) => Object.keys(errors.value[index] ?? {}).length > 0

const saving = useSubmission(async () => {
  checked.value = true
  for (const [index, entry] of entries.value.entries()) if (isWrong(index)) entry.open = true
  if (errors.value.some((_, index) => isWrong(index))) return false

  await settle(entries.value.map(({ draft }) => draft), leaving.value)
  if (phrase) await remove(phrase)
  emit('fini')
}, { once: true })
const problem = computed(() => saving.errors.value.message
  || (errors.value.some((_, index) => isWrong(index)) ? 'Il reste un champ à corriger.' : ''))

const action = computed(() => {
  if (!leaving.value.length) return 'Tout ranger'
  return entries.value.length ? 'Ranger et sortir' : 'Tout sortir'
})
</script>

<template>
  <UxEcoute
    v-if="step === 'listen' || step === 'read'"
    :phrase="text"
    :analyse="step === 'read'"
    @fini="listening?.finish()"
    @ecrire="write"
    @fermer="emit('fini')"
  />

  <UxEcran v-else-if="step === 'write'">
    <template #entete>
      <UxEntete
        titre="Écrire une phrase"
        retour="/"
      />
    </template>
    <UxTexte v-if="micFailure">
      {{ MICRO[micFailure] }}
    </UxTexte>
    <UxFormulaire @valider="analyse">
      <UxZoneTexte
        v-model="text"
        libelle="Ce que vous rangez ou sortez"
        aide="Par exemple : « J’ai mis 3 steaks hachés dans le tiroir du haut et j’ai pris une pizza »."
        :maxlength="SENTENCE_MAX_LENGTH"
        curseur
        @valider="analyse"
      />
    </UxFormulaire>
    <template #pied>
      <UxPile espace="serre">
        <UxBouton
          :desactive="!text.trim()"
          @click="analyse"
        >
          Continuer
        </UxBouton>
        <UxBouton
          v-if="canListen()"
          variante="discret"
          icone="micro"
          @click="startListening"
        >
          {{ micFailure ? 'Réessayer le micro' : 'Dicter' }}
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>

  <UxEcran v-else>
    <template #entete>
      <UxEntete
        titre="C’est bien ça&nbsp;?"
        :sous-titre="`« ${text} »`"
        retour="/"
      />
    </template>
    <UxErreur :texte="loading.errors.value.message" />
    <UxErreur
      v-if="failure && failure !== 'offline'"
      :texte="ANALYSE[failure]"
    />
    <UxTexte v-else-if="!entries.length && !exits.length">
      Il n’y a aucun produit à ranger ni à sortir.
    </UxTexte>

    <template v-if="exits.length">
      <UxTexte niveau="section">
        Ce qui sort
      </UxTexte>
      <UxCarteSortie
        v-for="(exit, index) in exits"
        :key="index"
        v-model="exit.quantity"
        :dit="exit.asked.name"
        :nom="exit.name"
        :choix="exit.choices"
        :lots="lotsOf(index)"
        :stock="stockOf(exit)"
        :demande="exit.asked.quantity"
        :congelateurs="freezers ?? []"
        @choisir="exits[index] = chooseExit(exit, $event, stock)"
        @retirer="exits.splice(index, 1)"
      />
    </template>

    <UxTexte
      v-if="exits.length && entries.length"
      niveau="section"
    >
      Ce qui entre
    </UxTexte>
    <UxCarteRangement
      v-for="(entry, index) in entries"
      :key="entry.draft.itemId"
      v-model="entry.draft"
      v-model:ouverte="entry.open"
      :congelateurs="freezers ?? []"
      :erreurs="errors[index] ?? {}"
      @retirer="entries.splice(index, 1)"
    />
    <UxTexte
      v-if="entries.length"
      niveau="discret"
    >
      Durées conseillées, pas une règle sanitaire.
    </UxTexte>
    <UxBouton
      variante="secondaire"
      icone="plus"
      @click="addBlank"
    >
      Ajouter un produit
    </UxBouton>

    <template #pied>
      <UxPile espace="serre">
        <UxErreur :texte="problem" />
        <UxBouton
          icone="valider"
          :desactive="saving.pending.value || (!entries.length && !leaving.length)"
          @click="saving.submit()"
        >
          {{ action }}
        </UxBouton>
        <UxPile :sens="canListen() ? 'grille' : 'colonne'">
          <UxBouton
            v-if="canListen()"
            variante="discret"
            @click="startListening"
          >
            Redire
          </UxBouton>
          <UxBouton
            variante="discret"
            @click="write"
          >
            Corriger
          </UxBouton>
        </UxPile>
      </UxPile>
    </template>
  </UxEcran>
</template>
