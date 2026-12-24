import withNuxt from './.nuxt/eslint.config.mjs'
import { pagesUx } from './eslint/pages-ux'

export default withNuxt(
  {
    files: ['app/pages/**/*.vue'],
    plugins: { givre: { rules: { 'pages-ux': pagesUx } } },
    rules: { 'givre/pages-ux': 'error' },
  },
  {
    // La synchronisation et le parseur de dictée vivent dans app/lib et se testent sans navigateur.
    files: ['app/lib/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', {
        patterns: [{
          group: ['vue', 'vue-*', '@vue/*', 'nuxt', 'nuxt/*', '#*'],
          message: 'app/lib ne dépend ni de Vue ni de Nuxt.',
        }],
      }],
    },
  },
)
