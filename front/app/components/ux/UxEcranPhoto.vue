<script setup lang="ts">
import type { PhotoFailure } from '~/composables/usePhotos'
import { draftErrors } from '~/lib/draft'
import type { SeenEntry } from '~/lib/photo'
import { countUnits, draftsToStore, goesToFreezer, inStock, nameEntry, placeEntry, products, toSeenEntry } from '~/lib/photo'
import { placeName } from '~/lib/suggestions'
import { uuidv7 } from '~/lib/uuid'

/**
 * Photographier ses courses ou un tiroir, vérifier les produits que Claude y a vus, puis tout ranger d'un geste.
 * Plusieurs photos peuvent se suivre avant de ranger. Sans réseau, la photo est gardée par l'appareil et attend sur l'accueil.
 * Une page sur téléphone, un UxVolet à côté du stock sur grand écran.
 */
const { gardee = '' } = defineProps<{
  /** L'identifiant d'une photo gardée. Sans lui, la caméra s'ouvre. */
  gardee?: string
}>()

const emit = defineEmits<{
  /** Tout est rangé, la photo est gardée, ou la personne renonce. */
  fini: []
  /** Elle préfère écrire le nom des produits. */
  ecrire: []
}>()

const CONSIGNE = 'Vos courses ou un tiroir, étiquettes visibles.'
const NOTE = 'Claude lit la photo. Givre ne la garde pas.'
const ECHECS = {
  unreadable: { titre: 'Je ne reconnais rien', texte: 'La photo est peut-être trop sombre ou floue. Allumez la lumière et tournez les étiquettes vers vous.' },
  limited: { titre: 'Un peu de patience', texte: 'Beaucoup de photos en peu de temps. Réessayez dans quelques minutes, ou écrivez les produits.' },
  unavailable: { titre: 'La photo n’a pas été lue', texte: 'La lecture des photos ne répond pas. Réessayez plus tard, ou écrivez les produits.' },
} as const

const dansVolet = inject(UX_VOLET, undefined) !== undefined

const { household } = useHousehold()
const { freezers } = useFreezers()
const { items, load } = useItems()
const { photos, read, keep, remove, putAway } = usePhotos()
const { warn } = useUndo()

const step = ref<'take' | 'read' | 'check' | 'failed'>('take')
const image = shallowRef<ArrayBuffer>()
const source = usePhotoUrl(() => image.value)
const failure = ref<Exclude<PhotoFailure, 'offline'>>('unreadable')
/** Pourquoi une photo de plus n'a rien ajouté : ce qui est déjà vérifié reste à l'écran. */
const notice = ref('')

const entries = ref<SeenEntry[]>([])
const others = ref<SeenProduct[]>([])
const started = computed(() => entries.value.length + others.value.length > 0)
const stock = computed(() => ({ items: items.value ?? [], freezers: freezers.value ?? [] }))

/** Le tiroir choisi pour tout, vide si chaque produit va à sa place habituelle. */
const place = ref('')
const places = computed(() => [
  { valeur: '', libelle: 'Chacun à sa place' },
  ...stock.value.freezers.flatMap(({ compartments }) => compartments.map(({ id }) => ({ valeur: id, libelle: placeName(stock.value.freezers, id) ?? '' }))),
])
watch(place, (chosen) => {
  entries.value = entries.value.map(entry => placeEntry(entry, chosen))
})

/** La photo gardée à effacer une fois ses produits rangés. Vide si elle a été reprise. */
let kept = gardee

/** Change à chaque étape : une lecture abandonnée ne revient pas. */
let attempt = 0
function goTo(next: typeof step.value) {
  attempt++
  step.value = next
}
onBeforeUnmount(() => attempt++)

/** L'appareil a presque toujours une copie des articles. Sinon, il faut l'attendre pour les reconnaître. */
const loading = useSubmission(load)
const loaded = household.value ? loading.submit() : undefined

const taking = useSubmission(async (photo: Blob) => {
  const current = attempt
  const shrunk = await (await shrinkPhoto(photo, READING_SIDE)).arrayBuffer()
  if (current === attempt) void analyse(shrunk)
})

async function analyse(photo: ArrayBuffer) {
  const previous = image.value
  image.value = photo
  notice.value = ''
  goTo('read')
  const current = attempt
  const [answer] = await Promise.all([read(photo), loaded])
  if (current !== attempt) return
  if (answer === 'offline') return keepForLater(photo, previous)
  if (Array.isArray(answer) && answer.length) return check(answer)

  failure.value = Array.isArray(answer) ? 'unreadable' : answer
  if (!started.value) return goTo('failed')
  image.value = previous
  notice.value = `Dernière photo : ${ECHECS[failure.value].texte}`
  goTo('check')
}

async function keepForLater(photo: ArrayBuffer, previous: ArrayBuffer | undefined) {
  try {
    if (!kept || started.value) await keep({ id: uuidv7(), image: photo })
  }
  catch {
    failure.value = 'unavailable'
    return goTo('failed')
  }
  if (!started.value) {
    warn('Photo gardée, lue au retour du réseau')
    return emit('fini')
  }
  image.value = previous
  notice.value = 'Pas de réseau : la dernière photo est gardée, et attend sur l’accueil.'
  goTo('check')
}

function check(answer: SeenProduct[]) {
  const frozen = answer.filter(product => goesToFreezer(product, stock.value.items))
  entries.value.push(...frozen.map(product => toSeenEntry(product, stock.value, place.value)))
  // Un produit sans nom ne sera pas rangé : il se voit d'abord.
  entries.value.sort((a, b) => Number(a.seen.name !== null) - Number(b.seen.name !== null))
  others.value.push(...answer.filter(product => !frozen.includes(product)))
  goTo('check')
}

function freeze(product: SeenProduct) {
  others.value = others.value.filter(other => other !== product)
  entries.value.push(toSeenEntry(product, stock.value, place.value))
}

onMounted(async () => {
  if (!gardee) return
  const saved = photos.value.find(({ id }) => id === gardee)
  // Déjà rangée ou supprimée : il n'y a plus rien à montrer.
  if (!saved) return emit('fini')
  if (!saved.products) return analyse(saved.image)
  image.value = saved.image
  await loaded
  if (saved.products.length) check(saved.products)
  else goTo('failed')
})

/** Une photo gardée ne sert plus : elle s'efface, qu'elle soit reprise ou remplacée par du texte. */
async function discard() {
  if (kept) await remove(kept)
  kept = ''
}

async function retake() {
  await discard()
  goTo('take')
}
async function write() {
  await discard()
  emit('ecrire')
}
const cancel = () => started.value ? goTo('check') : kept ? emit('fini') : goTo('take')

const unnamed = computed(() => entries.value.filter(({ seen, draft }) => seen.name === null && draft.quantity > 0 && !draft.name.trim()).length)
const drafts = computed(() => draftsToStore(entries.value, stock.value))
const total = computed(() => countUnits(drafts.value))

const checked = ref(false)
const isStored = ({ draft }: SeenEntry) => drafts.value.some(({ itemId }) => itemId === draft.itemId)
const errorsOf = (entry: SeenEntry) => checked.value && isStored(entry) ? draftErrors(entry.draft) : {}
const isWrong = (entry: SeenEntry) => Object.keys(errorsOf(entry)).length > 0

const saving = useSubmission(async () => {
  checked.value = true
  for (const entry of entries.value) if (isWrong(entry)) entry.open = true
  if (!drafts.value.length || entries.value.some(isWrong)) return false

  await putAway(drafts.value)
  await discard()
  emit('fini')
}, { once: true })
const problem = computed(() => saving.errors.value.message || (entries.value.some(isWrong) ? 'Il reste un champ à corriger.' : ''))
</script>

<template>
  <UxLecturePhoto
    v-if="step === 'read'"
    :source="source"
    @annuler="cancel"
  />

  <UxEcran v-else-if="step === 'take' && dansVolet">
    <template #entete>
      <UxEntete
        titre="Ajouter par photo"
        :sous-titre="CONSIGNE"
      />
    </template>
    <UxErreur :texte="taking.errors.value.message" />
    <UxDepotPhoto
      :desactive="taking.pending.value"
      @photo="taking.submit"
    />
    <UxTexte niveau="discret">
      {{ NOTE }}
    </UxTexte>
    <UxBouton
      v-if="started"
      variante="discret"
      icone="retour"
      @click="goTo('check')"
    >
      Revenir aux produits
    </UxBouton>
  </UxEcran>
  <UxAppareilPhoto
    v-else-if="step === 'take' && (!gardee || image)"
    :titre="started ? 'Ajouter une photo' : undefined"
    :consigne="CONSIGNE"
    :note="NOTE"
    :erreur="taking.errors.value.message"
    :desactive="taking.pending.value"
    @photo="taking.submit"
    @fermer="started ? goTo('check') : emit('fini')"
  />

  <UxEcran v-else-if="step === 'failed'">
    <template #entete>
      <UxEntetePhoto
        :titre="ECHECS[failure].titre"
        @fermer="emit('fini')"
      />
    </template>
    <img
      :src="source"
      alt="Votre photo"
      class="h-64 w-full shrink-0 rounded-2xl bg-tiroir object-cover"
    >
    <UxTexte>
      {{ ECHECS[failure].texte }}
    </UxTexte>
    <template #pied>
      <UxPile espace="serre">
        <UxBouton
          v-if="failure === 'unreadable'"
          icone="photo"
          @click="retake"
        >
          Reprendre la photo
        </UxBouton>
        <UxBouton
          v-else
          @click="image && analyse(image)"
        >
          Réessayer
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="write"
        >
          Écrire à la place
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>

  <UxEcran v-else-if="step === 'check'">
    <template #entete>
      <UxEntetePhoto
        titre="C’est bien ça&nbsp;?"
        :sous-titre="unnamed ? `${products(unnamed)} à préciser` : undefined"
        :source="source"
        @fermer="emit('fini')"
      />
    </template>
    <img
      v-if="dansVolet"
      :src="source"
      alt="Votre photo"
      class="h-48 w-full shrink-0 rounded-2xl bg-tiroir object-cover"
    >
    <UxErreur :texte="loading.errors.value.message" />
    <UxErreur :texte="notice" />
    <UxMenu
      v-if="entries.length"
      v-model="place"
      libelle="Où ranger&nbsp;?"
      :options="places"
    />
    <UxProduitVu
      v-for="(entry, index) in entries"
      :key="entry.draft.itemId"
      v-model="entry.draft"
      v-model:ouvert="entry.open"
      :description="entry.seen.description"
      :inconnu="entry.seen.name === null"
      :deja-la="inStock(entry.draft.name, stock)"
      :congelateurs="stock.freezers"
      :erreurs="errorsOf(entry)"
      @nommer="entries[index] = nameEntry(entry, $event, stock, place)"
    />
    <UxTexte
      v-if="entries.length"
      niveau="discret"
    >
      Durées conseillées, pas une règle sanitaire.
    </UxTexte>
    <UxHorsCongelateur
      :noms="others.map(({ name }) => name ?? '')"
      @congeler="freeze(others[$event]!)"
    />
    <template #pied>
      <UxPile espace="serre">
        <UxErreur :texte="problem" />
        <UxBouton
          icone="valider"
          :desactive="saving.pending.value || !total"
          @click="saving.submit()"
        >
          {{ total ? `Ranger ${products(total)}` : 'Rien à ranger' }}
        </UxBouton>
        <UxBouton
          variante="discret"
          @click="goTo('take')"
        >
          Ajouter une photo
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
