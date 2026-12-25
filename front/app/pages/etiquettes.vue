<script setup lang="ts">
import type { FormatTexts } from '~/lib/label-formats'
import { FORMAT_FIELDS, formatTexts, readFormat, SHEET_PRESETS, sheetCells, THERMAL_PRESETS } from '~/lib/label-formats'
import { labelAddress, shortCode } from '~/lib/labels'

/** Régler la planche A4 et l'imprimante thermique du foyer. */
definePageMeta({ middleware: 'household' })

const EXAMPLE_ID = '01a2a8e1-5c15-7045-ac0b-a2d5a4c991d7'
const EXAMPLE = {
  name: 'Lasagnes',
  portion: '2 portions',
  frozenOn: '2026-10-03',
  bestBefore: '2027-01-03',
  code: shortCode(EXAMPLE_ID),
  address: labelAddress(EXAMPLE_ID, window.location.origin),
}
const PRESETS = { sheet: SHEET_PRESETS, thermal: THERMAL_PRESETS }

/** Ouvert depuis une étiquette, le retour y ramène. */
const router = useRouter()
const from = String(router.options.history.state.back ?? '')
const back = from.startsWith('/produits/') ? from : '/foyer'

const { household } = useHousehold()
const { formats, load, save } = useLabelFormats()
const { prepare, layout, printTest } = useLabelPrinter()

const output = ref(labelOutput())
type Texts = { [Output in LabelOutput]: FormatTexts<Output> }
const texts = ref<Texts>()
/** Les réglages à l'ouverture : seul ce que la personne change ensuite est enregistré. */
let original: Texts | undefined
const loading = useSubmission(async () => {
  await load()
  await prepare(EXAMPLE.name)
  original = { sheet: formatTexts(formats.value.sheet), thermal: formatTexts(formats.value.thermal) }
  texts.value = original
})
onMounted(() => household.value && loading.submit())

const sheet = computed(() => texts.value && readFormat('sheet', texts.value.sheet))
const thermal = computed(() => texts.value && readFormat('thermal', texts.value.thermal))
const current = computed(() => output.value === 'sheet' ? sheet.value : thermal.value)
const fields = computed(() => Object.entries(FORMAT_FIELDS[output.value]).map(([key, { label }]) => ({ key, label })))
const errors = computed((): Partial<Record<string, string>> => current.value?.errors ?? {})

/** Le réglage à l'écran, s'il peut servir. */
const chosen = computed(() => current.value?.format && !current.value.problem
  ? { output: output.value, format: current.value.format } as LabelFormat
  : undefined)
const preview = computed(() => chosen.value && layout(EXAMPLE, chosen.value))
/** Même s'il dépasse de la feuille, pour voir où. */
const cells = computed(() => sheet.value?.format ? sheetCells(sheet.value.format) : [])
const alert = computed(() => current.value?.problem ?? (current.value?.format ? undefined : 'Un champ est à corriger.'))

const presets = computed(() => PRESETS[output.value].map(({ name }) => ({ valeur: name, libelle: name })))
const preset = computed({
  get: () => {
    const shown = JSON.stringify(current.value?.format)
    return PRESETS[output.value].find(({ format }) => JSON.stringify(format) === shown)?.name ?? ''
  },
  set: (name) => {
    const format = PRESETS[output.value].find(preset => preset.name === name)?.format
    if (texts.value && format) texts.value = { ...texts.value, [output.value]: formatTexts(format) }
  },
})

function write(key: string, text: string) {
  if (texts.value) texts.value = { ...texts.value, [output.value]: { ...texts.value[output.value], [key]: text } }
}

const testing = useSubmission(async () => {
  if (chosen.value) await printTest(chosen.value)
})
/** Les deux sorties : la personne a pu régler l'une, puis regarder l'autre. */
const changed = computed(() => (['sheet', 'thermal'] as const).filter(key =>
  texts.value && JSON.stringify(texts.value[key]) !== JSON.stringify(original?.[key])))
const saving = useSubmission(async () => {
  for (const key of changed.value) {
    const { format, problem } = (key === 'sheet' ? sheet : thermal).value ?? {}
    if (!format || problem) {
      output.value = key
      return
    }
  }
  for (const key of changed.value) await save({ output: key, format: (key === 'sheet' ? sheet : thermal).value!.format! } as LabelFormat)
  if (back === from) router.back()
  else await navigateTo(back, { replace: true })
})
</script>

<template>
  <UxEcran disposition="large">
    <template #entete>
      <UxEntete
        titre="Formats d’étiquettes"
        :retour="back"
      >
        <UxOnglets
          v-model="output"
          libelle="Imprimante"
          :options="[{ valeur: 'sheet', libelle: 'Planche' }, { valeur: 'thermal', libelle: 'Thermique' }]"
        />
      </UxEntete>
    </template>

    <UxErreur
      v-if="!household"
      texte="Le service est momentanément indisponible."
    />
    <UxErreur :texte="loading.errors.value.message" />
    <UxColonnes v-if="texts">
      <UxPile>
        <UxApercuFormat
          v-if="output === 'sheet'"
          :titre="cells.length ? `${cells.length} par feuille` : 'Planche'"
          note="Feuille A4, 210 × 297 mm."
          :alerte="alert"
        >
          <UxPlanche :cases="cells" />
        </UxApercuFormat>
        <UxErreur
          v-else
          :texte="alert"
        />
        <UxEtiquette
          v-if="preview && output === 'thermal'"
          :etiquette="preview"
          description="Exemple d’étiquette dans ce format"
        />
        <UxTexte v-if="preview && !preview.qr">
          Trop petit pour un QR code lisible : les étiquettes s’imprimeront sans.
        </UxTexte>
      </UxPile>
      <UxPile>
        <UxFiltres
          v-model="preset"
          libelle="Formats courants"
          :options="presets"
        />
        <UxFormulaire @valider="saving.submit()">
          <UxPile sens="grille">
            <UxChamp
              v-for="{ key, label } in fields"
              :key="`${output} ${key}`"
              :model-value="(texts[output] as Record<string, string>)[key]"
              :libelle="label"
              inputmode="decimal"
              autocomplete="off"
              :erreur="errors[key]"
              @update:model-value="text => write(key, text)"
            />
          </UxPile>
        </UxFormulaire>
        <UxTexte niveau="discret">
          {{ output === 'sheet'
            ? 'Imprimez la page de test sur du papier, puis posez-la contre votre planche devant une lampe.'
            : 'La taille est écrite sur l’emballage du rouleau. Le cadre de la page de test doit tomber juste sur l’étiquette.' }}
        </UxTexte>
      </UxPile>
      <!-- Sous les champs sur téléphone : le dessin de la planche reste près d'eux. -->
      <UxEtiquette
        v-if="preview && output === 'sheet'"
        :etiquette="preview"
        description="Exemple d’étiquette dans ce format"
      />
    </UxColonnes>

    <template #pied>
      <UxPile>
        <UxErreur :texte="saving.errors.value.message || testing.errors.value.message" />
        <UxPile sens="grille">
          <UxBouton
            variante="secondaire"
            :desactive="!chosen || testing.pending.value"
            @click="testing.submit()"
          >
            Page de test
          </UxBouton>
          <UxBouton
            :desactive="!chosen || saving.pending.value"
            @click="saving.submit()"
          >
            Enregistrer
          </UxBouton>
        </UxPile>
      </UxPile>
    </template>
  </UxEcran>
</template>
