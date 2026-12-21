// Bundled into lib/markdown.bundle.mjs by bundle-markdown.mjs. Mirrors the app's
// <Markdown> (react-markdown + rehype-highlight): raw HTML in a card is shown as
// text, never run.
import rehypeHighlight from 'rehype-highlight'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import { unified } from 'unified'

const htmlAsText = () => (tree) => {
  const visit = (node) => {
    if (node.type === 'html') node.type = 'text'
    node.children?.forEach(visit)
  }
  visit(tree)
}

const processor = unified()
  .use(remarkParse)
  .use(htmlAsText)
  .use(remarkRehype)
  .use(rehypeHighlight)

const escape = (text) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const escapeAttr = (text) => escape(text).replace(/"/g, '&quot;')
const VOID = new Set(['br', 'hr', 'img', 'input'])

// Minimal hast serializer for what remark-rehype and rehype-highlight produce.
const toHtml = (node) => {
  if (node.type === 'text') return escape(node.value)
  if (node.type === 'element') {
    const attrs = Object.entries(node.properties ?? {})
      .filter(([, value]) => value !== false && value != null)
      .map(([key, value]) => {
        const name = key === 'className' ? 'class' : key
        const text = Array.isArray(value) ? value.join(' ') : String(value)
        return ` ${name}="${escapeAttr(text)}"`
      })
      .join('')
    if (VOID.has(node.tagName)) return `<${node.tagName}${attrs}>`
    return `<${node.tagName}${attrs}>${(node.children ?? []).map(toHtml).join('')}</${node.tagName}>`
  }
  return (node.children ?? []).map(toHtml).join('')
}

export const renderMarkdown = (source) => {
  const text = String(source).trim()
  if (!text) return ''
  return toHtml(processor.runSync(processor.parse(text), text))
}
