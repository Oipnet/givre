<script setup lang="ts">
/**
 * Volet posé à droite du contenu, sur grand écran. Il contient un écran entier, comme UxEcranProduit :
 * UxEcran et UxEntete s'y adaptent, et une croix remplace le bouton « Retour ». Échap le ferme aussi.
 * Se place dans l'emplacement `volet` de UxEcran.
 */
defineProps<{ libelle: string }>()

const emit = defineEmits<{ fermer: [] }>()

provide(UX_VOLET, () => emit('fermer'))

const volet = useTemplateRef('volet')
const surTouche = (event: KeyboardEvent) => event.key === 'Escape' && emit('fermer')

onMounted(() => {
  volet.value?.focus({ preventScroll: true })
  window.addEventListener('keydown', surTouche)
})
onUnmounted(() => window.removeEventListener('keydown', surTouche))
</script>

<template>
  <aside
    ref="volet"
    tabindex="-1"
    :aria-label="libelle"
    class="sticky top-6 mt-1 mr-4 flex max-h-[calc(100dvh-9rem)] w-104 shrink-0 flex-col overflow-hidden rounded-3xl border-2 border-trait bg-fond text-encre outline-none"
  >
    <slot />
  </aside>
</template>
