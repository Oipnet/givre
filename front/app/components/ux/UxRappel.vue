<script setup lang="ts">
/** Un rappel hebdomadaire : actif ou non, son jour et son heure. */
defineProps<{ libelle: string }>()

const actif = defineModel<boolean>('actif', { required: true })
/** De 1 (lundi) à 7 (dimanche). */
const jour = defineModel<number>('jour', { required: true })
/** HH:MM. */
const heure = defineModel<string>('heure', { required: true })

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const CHAMP = 'h-14 rounded-2xl border-2 border-trait bg-fond px-3 text-lg font-medium text-encre'

function choisirHeure(event: Event) {
  const champ = event.target as HTMLInputElement
  // Vidé, le champ reprend l'heure enregistrée.
  if (champ.value) heure.value = champ.value
  else champ.value = heure.value
}
</script>

<template>
  <div
    role="group"
    :aria-label="libelle"
  >
    <UxInterrupteur
      v-model="actif"
      :libelle="libelle"
    />
    <div
      v-if="actif"
      class="flex flex-wrap items-center gap-2 pb-2"
    >
      <!-- Dans une carte étroite, l'heure passe sous le jour, avec son « à ». -->
      <span class="flex flex-1 items-center gap-2">
        <span
          aria-hidden="true"
          class="w-5"
        >Le</span>
        <select
          v-model="jour"
          aria-label="Jour"
          class="min-w-32 flex-1"
          :class="[CHAMP, UX_FOCUS]"
        >
          <option
            v-for="(nom, index) in JOURS"
            :key="nom"
            :value="index + 1"
          >
            {{ nom }}
          </option>
        </select>
      </span>
      <span class="flex flex-1 items-center gap-2">
        <span
          aria-hidden="true"
          class="w-5 text-center"
        >à</span>
        <input
          type="time"
          required
          aria-label="Heure"
          :value="heure"
          class="min-w-28 flex-1"
          :class="[CHAMP, UX_FOCUS]"
          @change="choisirHeure"
        >
      </span>
    </div>
  </div>
</template>
