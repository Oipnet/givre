<script setup lang="ts">
import { longDate } from '~/lib/dates'
import { formatNumber, sheetCells } from '~/lib/label-formats'
import { labelsOf } from '~/lib/labels'

/** Imprimer les étiquettes d'un lot. */
definePageMeta({ middleware: 'household' })

const id = String(useRoute().params.id)
const card = useSheetAddress(id)
const { household } = useHousehold()
const { load, item, line, lots, place } = useProduct(() => id)
const { formats, formatOf } = useLabelFormats()
const { prepare, layout, print } = useLabelPrinter()

const loading = useSubmission(async () => {
  await load()
  await prepare(item.value?.name)
})
onMounted(() => household.value && loading.submit())

const lotId = ref(id)
const lot = computed(() => lots.value.find(({ id }) => id === lotId.value) ?? lots.value[0])
const output = ref(labelOutput())
watch(output, saveLabelOutput)
const onePerPortion = ref(true)
const first = ref(0)

const labels = computed(() => lot.value ? labelsOf(lot.value, { onePerPortion: onePerPortion.value, origin: window.location.origin }) : [])
const preview = computed(() => labels.value[0] && layout(labels.value[0], formatOf(output.value)))
const cells = computed(() => sheetCells(formats.value.sheet))
watch(cells, ({ length }) => {
  if (first.value >= length) first.value = 0
})

const count = computed(() => `${labels.value.length} étiquette${labels.value.length > 1 ? 's' : ''}`)
const sheets = computed(() => Math.ceil((first.value + labels.value.length) / cells.value.length))
const outputs = computed(() => [
  { valeur: 'sheet' as const, libelle: 'Planche A4', detail: `${cells.value.length} par feuille` },
  { valeur: 'thermal' as const, libelle: 'Thermique', detail: `${formatNumber(formats.value.thermal.width)} × ${formatNumber(formats.value.thermal.height)} mm` },
])

const printing = useSubmission(() => print(labels.value, formatOf(output.value), first.value))
</script>

<template>
  <UxEcran disposition="large">
    <template #entete>
      <UxEntete
        titre="Étiquette"
        :sous-titre="line && `${line.name}, ${place}`"
        :retour="card"
      />
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <UxTexte v-if="household && !lot && !loading.pending.value && !loading.errors.value.message">
      Il n’en reste plus : rien à étiqueter.
    </UxTexte>
    <UxColonnes v-if="lot && preview">
      <UxPile>
        <UxEtiquette
          :etiquette="preview"
          :description="`Étiquette ${labels[0]!.code} : ${lot.name}, ${labels[0]!.portion}, congelé le ${longDate(lot.frozenOn)}, à finir le ${longDate(lot.bestBefore)}`"
        />
        <UxTexte v-if="!preview.qr">
          Ce format est trop petit pour un QR code lisible : l’étiquette s’imprime sans.
        </UxTexte>
      </UxPile>
      <UxPile espace="large">
        <UxChoix
          v-if="lots.length > 1"
          v-model="lotId"
          libelle="Quel lot ?"
          :options="lots.map(({ id: valeur, quantity, frozenOn }) => ({ valeur, libelle: `${quantity} × congelé le ${longDate(frozenOn)}` }))"
        />
        <UxChoix
          v-model="output"
          libelle="Imprimer sur"
          :options="outputs"
        />
        <UxInterrupteur
          v-if="lot.quantity > 1"
          v-model="onePerPortion"
          libelle="Une par portion"
          :aide="count"
        />
        <UxBouton
          variante="secondaire"
          vers="/etiquettes"
        >
          Régler les formats
        </UxBouton>
      </UxPile>
      <UxCarte
        v-if="output === 'sheet'"
        titre="Première case libre"
        :sous-titre="sheets > 1 ? `Touchez-la. Il faudra ${sheets} feuilles.` : 'Touchez-la si la planche est entamée.'"
      >
        <UxPlanche
          v-model="first"
          :cases="cells"
          :nombre="labels.length"
        />
      </UxCarte>
    </UxColonnes>

    <template
      v-if="lot"
      #pied
    >
      <UxPile>
        <UxErreur :texte="printing.errors.value.message" />
        <UxTexte
          niveau="discret"
          centre
        >
          À imprimer à 100 %, sans ajuster à la page.
        </UxTexte>
        <UxBouton
          icone="imprimer"
          :desactive="!preview || printing.pending.value"
          @click="printing.submit()"
        >
          Imprimer {{ count }}
        </UxBouton>
      </UxPile>
    </template>
  </UxEcran>
</template>
