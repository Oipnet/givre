import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    // L'application doit déjà tourner : docker compose up
    baseURL: process.env.BASE_URL ?? 'http://localhost:8080',
    locale: 'fr-FR',
    timezoneId: 'Europe/Paris',
    trace: 'on-first-retry',
    // Chromium complet : la version allégée, choisie par défaut, n'affiche pas les notifications.
    channel: 'chromium',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: 'telephone', use: { ...devices['Pixel 7'] }, testIgnore: 'grand-ecran.spec.ts' },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } }, testMatch: 'grand-ecran.spec.ts' },
  ],
})
