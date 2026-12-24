<script setup lang="ts">
/** Haut des écrans vus avant la connexion : le nom de l'appli, une phrase et un congélateur ouvert. */
defineProps<{
  titre: string
  sousTitre?: string
}>()
</script>

<template>
  <header class="mb-3 flex flex-1 flex-col justify-between gap-6 overflow-hidden bg-entete pt-[max(2rem,env(safe-area-inset-top))] text-entete-encre">
    <div class="px-6">
      <h1 class="text-6xl leading-none font-bold tracking-tighter">
        {{ titre }}
      </h1>
      <p
        v-if="sousTitre"
        class="mt-3 text-xl"
      >
        {{ sousTitre }}
      </p>
    </div>
    <!-- Dessin de la maquette : ses couleurs sont celles des aliments et du givre, les mêmes en clair et en sombre. -->
    <svg
      aria-hidden="true"
      class="h-[30dvh] max-h-90 w-full"
      viewBox="0 0 390 370"
      preserveAspectRatio="xMidYMin slice"
    >
      <path
        d="M70 40h250a14 14 0 0 1 14 14v316H56V54a14 14 0 0 1 14-14z"
        fill="#F4FBFF"
      />
      <path
        d="M76 60h238v310H76z"
        fill="#9CCBEA"
      />
      <path
        d="M76 60h238v26C296 98 284 84 262 92C240 102 226 84 204 92C180 100 168 82 144 94C120 102 98 84 76 96z"
        fill="#fff"
      />
      <g>
        <path
          d="M106 118h52v50h-52z"
          fill="#E8523F"
        />
        <path
          d="M106 118h52v14h-52z"
          fill="#fff"
        />
        <path
          d="M170 108h44v60h-44z"
          fill="#2F8F5B"
        />
        <circle
          cx="192"
          cy="138"
          r="13"
          fill="#A9E07F"
        />
        <path
          d="M226 126h62v42h-62z"
          fill="#FFC22E"
        />
        <path
          d="M226 140h62v10h-62z"
          fill="#fff"
        />
        <path
          d="M84 146h222v62a12 12 0 0 1-12 12H96a12 12 0 0 1-12-12z"
          fill="#DDF1FD"
          fill-opacity=".86"
        />
        <path
          d="M84 146h222v8H84z"
          fill="#fff"
        />
        <rect
          x="158"
          y="180"
          width="74"
          height="13"
          rx="6.5"
          fill="#6FAFD8"
        />
      </g>
      <g>
        <circle
          cx="126"
          cy="262"
          r="26"
          fill="#C9447A"
        />
        <circle
          cx="162"
          cy="268"
          r="20"
          fill="#E0709B"
        />
        <path
          d="M196 240h86v50h-86z"
          fill="#F1E3C8"
        />
        <path
          d="M206 250h40v5h-40zM206 260h54v5h-54z"
          fill="#7A5C32"
        />
        <path
          d="M84 262h222v62a12 12 0 0 1-12 12H96a12 12 0 0 1-12-12z"
          fill="#DDF1FD"
          fill-opacity=".86"
        />
        <path
          d="M84 262h222v8H84z"
          fill="#fff"
        />
        <rect
          x="158"
          y="296"
          width="74"
          height="13"
          rx="6.5"
          fill="#6FAFD8"
        />
      </g>
      <path
        d="M334 54l56-26v342h-56z"
        fill="#D3EAF8"
      />
      <path
        d="M334 54l56-26v12l-56 26z"
        fill="#fff"
      />
    </svg>
  </header>
</template>
