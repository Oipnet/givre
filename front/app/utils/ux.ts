import type { InjectionKey } from 'vue'

/** Retour visuel à l'appui, sans zoom au double appui : deux « −1 » rapides comptent pour deux. */
export const UX_APPUI = 'cursor-pointer touch-manipulation select-none motion-safe:transition motion-safe:active:scale-95 hover:brightness-95 active:brightness-90 disabled:pointer-events-none disabled:bg-trait disabled:text-discret'

/** Contour du focus au clavier, sur le fond de l'écran. */
export const UX_FOCUS = 'outline-offset-2 outline-encre focus-visible:outline-3'

/** Contour du focus au clavier, sur l'en-tête bleu. */
export const UX_FOCUS_ENTETE = 'outline-offset-2 outline-entete-encre focus-visible:outline-3'

/** Contour du focus dans une liste qui défile, où un contour extérieur serait coupé. */
export const UX_FOCUS_INTERIEUR = '-outline-offset-4 outline-current focus-visible:outline-3'

/** Donné par UxVolet à l'écran qu'il contient : ferme le volet. */
export const UX_VOLET: InjectionKey<() => void> = Symbol('volet')
