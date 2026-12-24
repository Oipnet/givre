import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({

  modules: ['@nuxt/eslint'],

  // Application monopage : le rendu se fait dans le navigateur.
  // Le serveur Nuxt sert la page et les routes de server/.
  ssr: false,
  devtools: { enabled: false },

  app: {
    head: {
      title: 'Givre',
      htmlAttrs: { lang: 'fr' },
      // Le fond du thème couvre aussi les côtés de l'écran et le rebond du défilement.
      bodyAttrs: { class: 'bg-fond' },
      meta: [
        // Sur Android, le clavier réduit l'écran : la barre du bas reste au-dessus.
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content' },
        { name: 'description', content: 'Ce qu’il y a dans nos congélateurs.' },
      ],
    },
  },

  css: ['@fontsource-variable/lexend', '~/assets/css/main.css'],

  // Privé : lu par le serveur Nuxt seulement, jamais envoyé au navigateur.
  // Remplacé à l'exécution par la variable NUXT_SYMFONY_URL.
  runtimeConfig: {
    symfonyUrl: '',
  },
  compatibilityDate: '2026-12-01',

  vite: {
    plugins: [tailwindcss()],
  },

  telemetry: false,

  eslint: {
    config: { stylistic: true },
  },
})
