import { RuleTester } from 'eslint'
import { describe, it } from 'vitest'
import * as vueParser from 'vue-eslint-parser'
import { pagesUx } from '../../eslint/pages-ux'

RuleTester.describe = describe
RuleTester.it = it

const page = (code: string) => ({ code, filename: 'app/pages/exemple.vue' })

new RuleTester({ languageOptions: { parser: vueParser } }).run('pages-ux', pagesUx, {
  valid: [
    page('<template><UxEcran><UxTexte niveau="titre">Givre</UxTexte></UxEcran></template>'),
    page('<template><UxEcran><template #entete><UxEntete /></template></UxEcran></template>'),
  ],
  invalid: [
    { ...page('<template><div>Givre</div></template>'), errors: [{ messageId: 'element' }] },
    { ...page('<template><FicheArticle /></template>'), errors: [{ messageId: 'element' }] },
    { ...page('<template><UxTexte class="p-4" /></template>'), errors: [{ messageId: 'attribute' }] },
    { ...page('<template><UxTexte :class="classe" /></template>'), errors: [{ messageId: 'attribute' }] },
    { ...page('<template><UxTexte :style="style" /></template>'), errors: [{ messageId: 'attribute' }] },
    { ...page('<template><UxTexte v-html="texte" /></template>'), errors: [{ messageId: 'attribute' }] },
    { ...page('<template><UxEcran /></template><style>p { color: red }</style>'), errors: [{ messageId: 'style' }] },
  ],
})
