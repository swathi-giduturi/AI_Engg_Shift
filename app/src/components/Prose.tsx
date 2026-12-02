'use client'
import { useEffect, useRef } from 'react'

let mermaidReady: Promise<typeof import('mermaid').default> | null = null
function loadMermaid() {
  if (!mermaidReady) {
    mermaidReady = import('mermaid').then(m => {
      const dark = document.documentElement.getAttribute('data-theme') === 'dark' ||
        (!document.documentElement.hasAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches)
      m.default.initialize({ startOnLoad: false, securityLevel: 'strict', theme: dark ? 'dark' : 'default' })
      return m.default
    })
  }
  return mermaidReady
}

/** Rendered course Markdown. Adds copy buttons, scrollable tables and Mermaid diagrams after load. */
export function Prose({ html }: { html: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const root = ref.current
    if (!root) return
    root.querySelectorAll('table').forEach(t => {
      if (t.parentElement?.classList.contains('tbl')) return
      const w = document.createElement('div'); w.className = 'tbl'
      t.parentElement?.insertBefore(w, t); w.appendChild(t)
    })
    root.querySelectorAll('pre').forEach(pre => {
      const code = pre.querySelector('code')
      if (!code || pre.querySelector('.copy') || code.classList.contains('language-mermaid')) return
      const b = document.createElement('button')
      b.type = 'button'; b.className = 'copy noprint'; b.textContent = 'Copy'
      b.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(code.textContent ?? ''); b.textContent = 'Copied' } catch { b.textContent = 'Press Ctrl+C' }
        setTimeout(() => { b.textContent = 'Copy' }, 1500)
      })
      pre.appendChild(b)
    })
    let cancelled = false
    const blocks = Array.from(root.querySelectorAll('pre > code.language-mermaid'))
    if (blocks.length) {
      loadMermaid().then(async mermaid => {
        for (const [i, code] of blocks.entries()) {
          if (cancelled) return
          const pre = code.parentElement as HTMLElement
          try {
            const { svg } = await mermaid.render(`mmd-${Math.random().toString(36).slice(2)}-${i}`, code.textContent ?? '')
            const out = document.createElement('div'); out.className = 'mermaid-out'; out.innerHTML = svg
            pre.replaceWith(out)
          } catch {
            const note = document.createElement('p'); note.className = 'small muted'
            note.textContent = 'This diagram could not be drawn. Its source is shown below.'
            pre.before(note)
          }
        }
      }).catch(() => { /* diagram library failed to load: the source stays visible */ })
    }
    if (window.location.hash) {
      const el = document.getElementById(decodeURIComponent(window.location.hash.slice(1)))
      el?.scrollIntoView()
    }
    return () => { cancelled = true }
  }, [html])

  return <div ref={ref} className="prose" dangerouslySetInnerHTML={{ __html: html }} />
}
