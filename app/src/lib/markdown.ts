import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import rehypeSlug from 'rehype-slug'
import rehypeHighlight from 'rehype-highlight'
import rehypeStringify from 'rehype-stringify'
import { visit } from 'unist-util-visit'
import type { Element, Root } from 'hast'

const FILE_KEYS = ['lesson', 'lab', 'exercise', 'debug', 'solution', 'rubric', 'quiz', 'interview',
  'cheatsheet', 'resources', 'review', 'code-check', 'readme', 'starter', 'brief', 'design-review']

/**
 * Maps a link inside a course file to an app route.
 * Returns the href to use, or null when the target is a file that has no page in the app
 * (the link is then shown as plain text).
 */
export function rewriteHref(href: string, currentId: string): string | null {
  if (/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(href)) return href
  const [pathPart, hash = ''] = href.split('#')
  if (pathPart.endsWith('.md')) {
    const top = pathPart.split('/').pop()!
    const about: Record<string, string> = { 'WHO_IS_THIS_FOR.md': '/about/who/', 'HOW_THIS_WAS_BUILT.md': '/about/how/' }
    if (about[top]) return `${about[top]}${hash ? `#${hash}` : ''}`
  }
  if (!pathPart.endsWith('.md')) return null
  const base = pathPart.split('/').pop()!.replace(/\.md$/, '')
  const key = base === 'README' ? 'readme' : base
  if (!FILE_KEYS.includes(key)) return null
  const topic = /(?:^|\/)(\d+\.\d+)-[^/]+\//.exec(pathPart)
  const lab = /(?:^|\/)(\d+)-[^/]+\/module-lab\//.exec(pathPart)
  let id = currentId
  if (topic) id = topic[1]
  else if (lab) id = `lab-${Number(lab[1])}`
  else if (pathPart.includes('/')) return null
  return `/topic/${id}/${key}/${hash ? `#${hash}` : ''}`
}

function rehypeCourseLinks(currentId: string) {
  return (tree: Root) => {
    visit(tree, 'element', (node: Element, index, parent) => {
      if (node.tagName !== 'a' || typeof node.properties?.href !== 'string') return
      const next = rewriteHref(node.properties.href, currentId)
      if (next === null) {
        if (parent && typeof index === 'number') {
          parent.children[index] = { type: 'element', tagName: 'span', properties: { className: ['deadlink'], title: 'File not shown in the app' }, children: node.children }
        }
        return
      }
      node.properties.href = next
      if (/^https?:/i.test(next)) { node.properties.target = '_blank'; node.properties.rel = ['noreferrer', 'noopener'] }
    })
  }
}

const cache = new Map<string, string>()

export async function renderMarkdown(md: string, currentId = ''): Promise<string> {
  const key = `${currentId}\u0000${md.length}\u0000${md.slice(0, 80)}\u0000${md.slice(-80)}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype)
    .use(rehypeSlug)
    .use(() => rehypeCourseLinks(currentId))
    .use(rehypeHighlight, { detect: false, ignoreMissing: true })
    .use(rehypeStringify)
    .process(md)
  const html = String(file)
  if (cache.size < 3000) cache.set(key, html)
  return html
}

/** Renders a short Markdown snippet and removes the wrapping paragraph, for use inside table cells and list rows. */
export async function renderInline(md: string, currentId = ''): Promise<string> {
  const html = await renderMarkdown(md, currentId)
  const m = /^<p>([\s\S]*)<\/p>\s*$/.exec(html.trim())
  return m && !m[1].includes('<p>') ? m[1] : html
}
