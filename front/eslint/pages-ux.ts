import type { Rule } from 'eslint'

interface TemplateNode {
  type: string
  rawName?: string
  name?: string
  loc: Rule.Node['loc']
  startTag?: { attributes: TemplateAttribute[] }
}

interface TemplateAttribute {
  directive: boolean
  key: { name: string | { name: string }, argument?: { name?: string } | null }
  loc: Rule.Node['loc']
}

type TemplateVisitor = Record<string, (node: TemplateNode) => void>

interface VueParserServices {
  defineTemplateBodyVisitor?: (visitor: TemplateVisitor) => Rule.RuleListener
  getDocumentFragment?: () => { children: { type: string, name?: string, loc: Rule.Node['loc'] }[] } | null
}

const STYLE_ATTRIBUTES = new Set(['class', 'style'])

function attributeName({ directive, key }: TemplateAttribute): string | undefined {
  if (!directive) return typeof key.name === 'string' ? key.name : key.name.name
  const directiveName = typeof key.name === 'string' ? key.name : key.name.name
  if (directiveName === 'html') return 'v-html'
  return directiveName === 'bind' ? key.argument?.name : undefined
}

/**
 * Une page n'assemble que des composants de components/ux :
 * ni balise HTML, ni classe, ni style.
 */
export const pagesUx: Rule.RuleModule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      element: 'Une page n’utilise que des composants Ux* : remplacez <{{ name }}> par un composant de components/ux.',
      attribute: 'Une page ne porte pas de mise en forme : déplacez « {{ name }} » dans un composant de components/ux.',
      style: 'Une page n’a pas de bloc <style> : la mise en forme va dans un composant de components/ux.',
    },
  },
  create(context) {
    const services = context.sourceCode.parserServices as VueParserServices
    if (!services.defineTemplateBodyVisitor) return {}

    const report = (loc: Rule.Node['loc'], messageId: string, name = '') => {
      if (loc) context.report({ loc, messageId, data: { name } })
    }

    return {
      ...services.defineTemplateBodyVisitor({
        VElement(node) {
          const name = node.rawName ?? ''
          if (name !== 'template' && !/^Ux[A-Z]/.test(name)) report(node.loc, 'element', name)

          for (const attribute of node.startTag?.attributes ?? []) {
            const attributeLabel = attributeName(attribute)
            if (attributeLabel === 'v-html' || (attributeLabel && STYLE_ATTRIBUTES.has(attributeLabel))) {
              report(attribute.loc, 'attribute', attributeLabel)
            }
          }
        },
      }),
      Program() {
        for (const block of services.getDocumentFragment?.()?.children ?? []) {
          if (block.type === 'VElement' && block.name === 'style') report(block.loc, 'style')
        }
      },
    }
  },
}
