<script setup lang="ts">
/**
 * Bord de givre d'un en-tête bleu, qui doit être `relative`.
 * Sur téléphone, la vague s'étire sur la largeur ; sur grand écran, elle garde sa taille et se répète.
 * Dans un UxEcran en deux moitiés, le givre passe à droite. `bord="droite"` ne montre que celui-là.
 */
const { bord = 'bas', couleur = 'fond' } = defineProps<{
  bord?: 'bas' | 'droite'
  /** Celle de ce qui vient dessous : le fond de l'écran, ou l'en-tête bleu sous une photo. */
  couleur?: 'fond' | 'entete'
}>()

const VAGUE = 'M0 40V24C14 20 22 25 34 19C47 12 55 17 68 20C84 24 92 9 110 7C128 5 136 18 152 20C170 22 178 14 194 16C212 18 220 27 238 24C256 21 262 6 282 5C300 4 308 17 324 20C342 23 352 12 366 13C378 14 384 19 390 18V40Z'
/** La vague suivie de son reflet, pour que le motif se raccorde. */
const REFLET = 'translate(780 0) scale(-1 1)'

const id = useId()
</script>

<template>
  <template v-if="bord === 'bas'">
    <svg
      aria-hidden="true"
      class="-mb-px block h-10 w-full lg:hidden"
      :class="couleur === 'fond' ? 'text-fond' : 'text-entete'"
      viewBox="0 0 390 40"
      preserveAspectRatio="none"
    >
      <path
        fill="currentColor"
        :d="VAGUE"
      />
    </svg>
    <svg
      aria-hidden="true"
      class="-mb-px hidden h-10 w-full lg:block moities:hidden"
      :class="couleur === 'fond' ? 'text-fond' : 'text-entete'"
    >
      <pattern
        :id="`${id}-bas`"
        width="780"
        height="40"
        patternUnits="userSpaceOnUse"
        fill="currentColor"
      >
        <path :d="VAGUE" />
        <path
          :d="VAGUE"
          :transform="REFLET"
        />
      </pattern>
      <rect
        width="100%"
        height="40"
        :fill="`url(#${id}-bas)`"
      />
    </svg>
  </template>
  <svg
    aria-hidden="true"
    class="absolute inset-y-0 -right-px hidden h-full w-10 text-fond moities:block"
  >
    <pattern
      :id="`${id}-droite`"
      width="40"
      height="780"
      patternUnits="userSpaceOnUse"
      fill="currentColor"
    >
      <!-- Échange x et y : la vague descend le long du bord. -->
      <g transform="matrix(0 1 1 0 0 0)">
        <path :d="VAGUE" />
        <path
          :d="VAGUE"
          :transform="REFLET"
        />
      </g>
    </pattern>
    <rect
      width="40"
      height="100%"
      :fill="`url(#${id}-droite)`"
    />
  </svg>
</template>
