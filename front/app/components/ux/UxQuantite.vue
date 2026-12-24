<script setup lang="ts">
/** Réglage d'un nombre d'unités, par « − » et « + » ou en tapant le nombre. `libelle` nomme ce qui est compté. */
const { min = 1, max = Infinity } = defineProps<{
  libelle: string
  min?: number
  max?: number
}>()

const quantite = defineModel<number>({ required: true })

/** Le champ peut être vide le temps d'écrire : la quantité garde alors sa dernière valeur. */
const texte = ref(String(quantite.value))
watch(quantite, (nombre) => {
  if (Number(texte.value) !== nombre) texte.value = String(nombre)
})

function ecrire() {
  texte.value = texte.value.replace(/\D/g, '')
  if (!texte.value) return
  const nombre = Math.min(max, Number(texte.value))
  texte.value = String(nombre)
  if (nombre >= min) quantite.value = nombre
}

function quitter() {
  texte.value = String(quantite.value)
}

const toutChoisir = (event: FocusEvent) => (event.target as HTMLInputElement).select()
</script>

<template>
  <div
    role="group"
    :aria-label="libelle"
    class="flex shrink-0 items-center gap-1.5"
  >
    <UxBoutonIcone
      icone="moins"
      :libelle="`Un de moins, ${libelle}`"
      variante="touche"
      :desactive="quantite <= min"
      @click="quantite--"
    />
    <input
      v-model="texte"
      type="text"
      inputmode="numeric"
      autocomplete="off"
      enterkeyhint="done"
      :aria-label="`Quantité, ${libelle}`"
      class="h-14 w-14 rounded-2xl border-2 border-trait bg-fond text-center text-2xl font-semibold text-encre"
      :class="UX_FOCUS"
      @input="ecrire"
      @focus="toutChoisir"
      @blur="quitter"
      @keydown.enter.prevent="($event.target as HTMLInputElement).blur()"
    >
    <UxBoutonIcone
      icone="plus"
      :libelle="`Un de plus, ${libelle}`"
      variante="touche"
      :desactive="quantite >= max"
      @click="quantite++"
    />
  </div>
</template>
