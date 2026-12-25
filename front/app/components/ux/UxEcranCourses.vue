<script setup lang="ts">
import type { Draft } from '~/lib/draft'
import { draftErrors } from '~/lib/draft'
import { describeConnection } from '~/lib/local'
import type { ShoppingRow } from '~/lib/shopping'
import { describeShopping, isFrozenProduct, toShoppingDraft } from '~/lib/shopping'

/**
 * La liste de courses du foyer, puis le rangement de ce qui est dans le panier.
 * Une page sur téléphone, un UxVolet à côté du stock sur grand écran.
 */
const { ranger } = defineProps<{
  /** Les courses sont faites : montre où va chaque produit du panier. */
  ranger?: boolean
}>()

const emit = defineEmits<{
  /** Passe au rangement (vrai), ou revient à la liste. */
  choisir: [ranger: boolean]
  /** Les courses sont rangées. */
  fini: []
}>()

const dansVolet = inject(UX_VOLET, undefined) !== undefined

const { household } = useHousehold()
const { freezers } = useFreezers()
const { items, load } = useItems()
const { connection, waiting } = useSync()
const { rows, buy, basket, gone, add, toggle, setQuantity, putAway } = useShopping()
const { message, undo } = useUndo()

const loading = useSubmission(load)
const loaded = household.value ? loading.submit() : Promise.resolve()

/** Le produit dont on règle le nombre. */
const counted = ref('')

/** Les produits du panier qui vont au congélateur. Les autres ne quittent que la liste. */
const entries = ref<{ key: string, draft: Draft, open: boolean }[]>([])
const others = computed(() => basket.value.filter(({ key }) => !entries.value.some(entry => entry.key === key)))
const checked = ref(false)

function freeze(row: ShoppingRow) {
  entries.value.push({ key: row.key, draft: toShoppingDraft(row, { items: items.value ?? [], freezers: freezers.value ?? [] }), open: false })
}

watch(() => ranger, async (open) => {
  await loaded
  entries.value = []
  checked.value = false
  if (!open) return
  // Un autre téléphone les a déjà rangées, ou l'adresse a été ouverte telle quelle.
  if (!basket.value.length) emit('choisir', false)
  for (const row of basket.value) if (isFrozenProduct(items.value ?? [], row.name)) freeze(row)
}, { immediate: true })

// Un autre téléphone vient de le ranger, ou de le ressortir du panier : il ne doit pas être rangé deux fois.
watch(basket, (rows) => {
  entries.value = entries.value.filter(({ key }) => rows.some(row => row.key === key))
})

const errors = computed(() => entries.value.map(({ draft }) => checked.value ? draftErrors(draft) : {}))
const isWrong = (index: number) => Object.keys(errors.value[index] ?? {}).length > 0
const saving = useSubmission(async () => {
  checked.value = true
  for (const [index, entry] of entries.value.entries()) if (isWrong(index)) entry.open = true
  if (errors.value.some((_, index) => isWrong(index))) return false
  await putAway(entries.value.map(({ draft }) => draft))
  emit('fini')
}, { once: true })
const problem = computed(() => saving.errors.value.message
  || (errors.value.some((_, index) => isWrong(index)) ? 'Il reste un champ à corriger.' : ''))
</script>

<template>
  <UxEcran v-if="ranger">
    <template #entete>
      <UxEntete
        titre="Ranger les courses"
        :sous-titre="entries.length ? 'Chaque produit retourne à sa place habituelle.' : undefined"
        retour="/courses"
      />
    </template>
    <UxCarteRangement
      v-for="(entry, index) in entries"
      :key="entry.key"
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
    <section
      v-if="others.length"
      class="flex flex-col gap-1 pl-3.5"
    >
      <h2 class="font-semibold text-discret">
        Pas au congélateur
      </h2>
      <div
        v-for="row in others"
        :key="row.key"
        class="flex min-h-16 flex-wrap items-center justify-end gap-2"
      >
        <span class="min-w-28 flex-1 text-lg font-semibold wrap-break-word">{{ row.name }}</span>
        <button
          type="button"
          :aria-label="`Congeler aussi ${row.name}`"
          class="min-h-14 rounded-2xl bg-tiroir px-4 font-semibold text-touche-encre"
          :class="[UX_APPUI, UX_FOCUS]"
          @click="freeze(row)"
        >
          Congeler aussi
        </button>
      </div>
    </section>
    <template #pied>
      <UxPile espace="serre">
        <UxErreur :texte="problem" />
        <UxBouton
          icone="valider"
          :desactive="saving.pending.value || !basket.length"
          @click="saving.submit()"
        >
          {{ entries.length ? 'Tout ranger' : 'Terminer' }}
        </UxBouton>
        <UxBouton
          v-if="dansVolet"
          variante="discret"
          icone="retour"
          @click="emit('choisir', false)"
        >
          Revenir à la liste
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>

  <UxEcran v-else>
    <template #entete>
      <UxEntete
        titre="Liste de courses"
        :sous-titre="items && describeShopping(rows)"
        retour="/"
      >
        <UxEtatReseau :texte="describeConnection(connection, waiting)" />
      </UxEntete>
    </template>
    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <template v-if="items">
      <section
        v-if="buy.length"
        aria-label="À acheter"
        class="rounded-[1.25rem] bg-tiroir py-1 pr-2.5 pl-3.5"
      >
        <UxLigneCourse
          v-for="row in buy"
          :key="row.key"
          :nom="row.name"
          :note="row.note"
          :quantite="row.quantity"
          :ouverte="counted === row.key"
          @update:ouverte="counted = row.key"
          @cocher="toggle(row)"
          @compter="setQuantity(row, $event)"
        />
      </section>
      <UxTexte v-else>
        {{ basket.length ? 'Tout est dans le panier.' : 'Il ne manque rien.' }}
      </UxTexte>
      <section
        v-if="basket.length"
        aria-labelledby="panier"
        class="px-3.5"
      >
        <h2
          id="panier"
          class="font-semibold text-discret"
        >
          Dans le panier
        </h2>
        <UxLigneCourse
          v-for="row in basket"
          :key="row.key"
          :nom="row.name"
          :quantite="row.quantity"
          coche
          @cocher="toggle(row)"
        />
      </section>
      <UxPuces
        v-if="gone.length"
        titre="Il n’y en a plus, à racheter&nbsp;?"
        :noms="gone"
        @choisir="add"
      />
    </template>
    <template #message>
      <UxAnnulation
        v-model="message"
        @annuler="undo"
      />
    </template>
    <template
      v-if="items"
      #pied
    >
      <UxPile>
        <UxAjoutListe
          libelle="Ajouter à la liste"
          @ajouter="add"
        />
        <UxBouton
          v-if="basket.length"
          @click="emit('choisir', true)"
        >
          J’ai fini mes courses
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
