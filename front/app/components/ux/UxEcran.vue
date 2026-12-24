<script setup lang="ts">
/**
 * Cadre d'un écran. Emplacements :
 * - `entete` : un UxEntete ;
 * - `message` : un UxAnnulation, affiché au-dessus du pied. Il décide lui-même quand il reçoit les appuis ;
 * - `pied` : l'action principale ou un UxBarreAction, toujours visible en bas.
 * - `volet` : un UxVolet, à droite du contenu sur grand écran.
 *
 * Dans un UxVolet, l'écran en prend la place : le contenu défile entre l'en-tête et le pied, et `message` reste à la page.
 *
 * Sur téléphone, une seule colonne. `disposition` règle l'affichage sur grand écran :
 * - `colonne` : l'en-tête sur toute la largeur, puis une colonne étroite ;
 * - `large` : le contenu occupe la largeur, pour des UxColonnes ;
 * - `moities` : l'en-tête et son dessin à gauche, le contenu à droite, pour la connexion et l'assistant.
 */
const { disposition = 'colonne' } = defineProps<{
  disposition?: 'colonne' | 'large' | 'moities'
  /** Le pied disparaît sur grand écran, où l'en-tête le remplace. */
  piedTelephone?: boolean
}>()

defineSlots<{
  default: () => unknown
  entete?: () => unknown
  message?: () => unknown
  pied?: () => unknown
  volet?: () => unknown
}>()

const dansVolet = inject(UX_VOLET, undefined) !== undefined

/** `--largeur` aligne l'en-tête, le contenu et le pied. */
const CLASSES = {
  colonne: 'lg:[--largeur:40rem]',
  large: 'lg:[--largeur:85rem]',
  moities: 'lg:grid lg:grid-cols-2 lg:grid-rows-[1fr_auto_auto_1fr] lg:[--largeur:30rem]',
} as const
</script>

<template>
  <template v-if="dansVolet">
    <slot name="entete" />
    <div class="flex min-h-0 flex-1 flex-col gap-3.5 overflow-y-auto px-5 pt-1 pb-5">
      <slot />
    </div>
    <div
      v-if="$slots.pied"
      class="border-t border-trait p-5"
    >
      <slot name="pied" />
    </div>
  </template>
  <div
    v-else
    class="mx-auto flex min-h-dvh max-w-md flex-col bg-fond font-sans text-encre lg:max-w-none"
    :class="CLASSES[disposition]"
    :data-moities="disposition === 'moities' || undefined"
  >
    <div
      v-if="$slots.entete"
      class="contents moities:sticky moities:top-0 moities:row-span-4 moities:grid moities:h-dvh"
    >
      <slot name="entete" />
    </div>
    <div :class="$slots.volet ? 'contents lg:mx-auto lg:flex lg:w-full lg:max-w-(--largeur) lg:flex-1 lg:items-start' : 'contents'">
      <main
        class="flex flex-1 flex-col gap-3.5 px-4 pb-6 lg:mx-auto lg:w-full lg:min-w-0 lg:max-w-(--largeur) moities:col-start-2 moities:row-start-2 moities:pt-6"
        :class="$slots.entete ? 'pt-1' : 'pt-[max(1.5rem,env(safe-area-inset-top))]'"
      >
        <slot />
      </main>
      <slot name="volet" />
    </div>
    <div class="sticky bottom-0 z-10 moities:static moities:col-start-2 moities:row-start-3">
      <div class="pointer-events-none absolute inset-x-3 bottom-full mb-2 lg:mx-auto lg:mb-6 lg:max-w-lg">
        <slot name="message" />
      </div>
      <div
        v-if="$slots.pied"
        class="border-t border-trait bg-fond px-3.5 pt-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] moities:border-t-0 moities:pt-0"
        :class="piedTelephone && 'lg:hidden'"
      >
        <div class="lg:mx-auto lg:max-w-(--largeur) lg:px-4">
          <slot name="pied" />
        </div>
      </div>
    </div>
  </div>
</template>
