/** Tracés des icônes, dessinés au trait dans un carré de 24 × 24. */
export const ICONES = {
  cloche: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 21h4',
  courses: 'M3 4h2.5l2.2 11h10.3l2-8H6.3M7.6 19a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0M15.1 19a1.4 1.4 0 1 0 2.8 0a1.4 1.4 0 1 0-2.8 0',
  descendre: 'M5 9l7 7 7-7',
  fermer: 'M6 6l12 12M18 6L6 18',
  ecranAccueil: 'M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 8v7M9 12l3 3 3-3',
  foyer: 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM10 20v-6h4v6',
  horsLigne: 'M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-3-2M2 9a15 15 0 0 1 4-2.6M22 9A15 15 0 0 0 10.5 5',
  image: 'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM7 9.5a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0M4 18l5-5 3 3 4-5 5 6',
  imprimer: 'M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z',
  menu: 'M4 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M18 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
  micro: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',
  modifier: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3',
  moins: 'M5 12h14',
  monter: 'M5 15l7-7 7 7',
  partager: 'M12 15V4M8 7l4-4 4 4M6 11H5v9h14v-9h-1',
  photo: 'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 1 0 0 7a3.5 3.5 0 0 0 0-7',
  plus: 'M12 5v14M5 12h14',
  repas: 'M5 10h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM2.5 12.5H5M19 12.5h2.5M9 6.5c0-1.2 1.2-1.2 1.2-2.7M14 6.5c0-1.2 1.2-1.2 1.2-2.7',
  retour: 'M15 5l-7 7 7 7',
  scanner: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M11 8v8M13.5 8v8M16 8v8',
  semaine: 'M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4',
  suivant: 'M9 5l7 7-7 7',
  valider: 'M5 12.5l5 5L19.5 7',
} as const

export type NomIcone = keyof typeof ICONES
