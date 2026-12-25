import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({

  modules: ['@nuxt/eslint', '@vite-pwa/nuxt'],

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
        // La barre d'état du téléphone prolonge l'en-tête : --color-entete, clair puis sombre.
        { name: 'theme-color', content: '#0B47C9', media: '(prefers-color-scheme: light)' },
        { name: 'theme-color', content: '#0A2C73', media: '(prefers-color-scheme: dark)' },
      ],
      link: [
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'icon', type: 'image/svg+xml', href: '/icones/givre.svg' },
        { rel: 'apple-touch-icon', href: '/icones/givre-180.png' },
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

  // La page devient un fichier, que le service worker garde pour ouvrir l'appli sans réseau.
  nitro: {
    prerender: { routes: ['/'] },
    routeRules: {
      '/**': {
        headers: {
          'x-content-type-options': 'nosniff',
          'x-frame-options': 'DENY',
          'referrer-policy': 'strict-origin-when-cross-origin',
        },
      },
      // Sans cela, un navigateur peut garder ce fichier après une mise à jour et chercher des scripts disparus.
      '/': { headers: { 'cache-control': 'no-cache' } },
    },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  telemetry: false,

  eslint: {
    config: { stylistic: true },
  },

  pwa: {
    // useAppUpdate() enregistre le service worker, et n'applique une nouvelle version que sur demande.
    registerType: 'prompt',
    client: { registerPlugin: false },
    manifest: {
      id: '/',
      start_url: '/',
      name: 'Givre',
      short_name: 'Givre',
      description: 'Ce qu’il y a dans nos congélateurs.',
      lang: 'fr',
      display: 'standalone',
      theme_color: '#0B47C9',
      background_color: '#0B47C9',
      icons: [
        { src: '/icones/givre-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icones/givre-512.png', sizes: '512x512', type: 'image/png' },
        { src: '/icones/givre-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
      // Appui long sur l'icône. Android en montre trois au plus, dans cet ordre ; l'iPhone n'en montre aucun.
      shortcuts: [
        { name: 'Scanner', url: '/scanner', icons: [{ src: '/icones/raccourci-scanner.png', sizes: '192x192', type: 'image/png' }] },
        { name: 'Dicter', url: '/dicter', icons: [{ src: '/icones/raccourci-micro.png', sizes: '192x192', type: 'image/png' }] },
        { name: 'Liste de courses', short_name: 'Courses', url: '/courses', icons: [{ src: '/icones/raccourci-courses.png', sizes: '192x192', type: 'image/png' }] },
      ],
    },
    strategies: 'buildSW',
    buildSW: {
      swSrc: 'service-worker/sw.ts',
      // Le « wasm » est le lecteur de codes-barres, pour scanner sans réseau.
      globPatterns: ['**/*.{js,css,html,woff2,svg,png,wasm}'],
    },
  },
})
