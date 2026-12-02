'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState, type ReactNode } from 'react'

const NAV = [
  { href: '/', label: 'Dashboard' },
  { href: '/roadmap/', label: 'Roadmap' },
  { href: '/labs/', label: 'Labs and projects' },
  { href: '/cheatsheets/', label: 'Cheat sheets' },
  { href: '/cards/', label: 'Interview cards' },
  { href: '/search/', label: 'Search' },
  { href: '/progress/', label: 'Progress' },
  { href: '/settings/', label: 'Settings' },
  { href: '/about/who/', label: 'Who it is for' },
  { href: '/about/how/', label: 'How it was built' },
]

function applyTheme(t: 'light' | 'dark' | 'system') {
  const root = document.documentElement
  if (t === 'system') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', t)
}

export function Shell({ children }: { children: ReactNode }) {
  const path = usePathname() ?? '/'
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')
  useEffect(() => {
    try { const t = localStorage.getItem('course-app:theme'); if (t === 'light' || t === 'dark') setTheme(t) } catch { /* ignore */ }
  }, [])
  const isCurrent = (href: string) => href === '/' ? path === '/' : path.startsWith(href)
  const cycle = () => {
    const next = theme === 'system' ? 'dark' : theme === 'dark' ? 'light' : 'system'
    setTheme(next); applyTheme(next)
    try { if (next === 'system') localStorage.removeItem('course-app:theme'); else localStorage.setItem('course-app:theme', next) } catch { /* ignore */ }
  }
  return (
    <div className="shell">
      <a className="skip" href="#content">Skip to content</a>
      <nav className="side" aria-label="Main">
        <Link href="/" className="brand">Agent Engineer Course<small>Study app</small></Link>
        <div className="nav">
          {NAV.slice(0, 5).map(n => <Link key={n.href} href={n.href} aria-current={isCurrent(n.href) ? 'page' : undefined}>{n.label}</Link>)}
          <div className="sep" />
          {NAV.slice(5).map(n => <Link key={n.href} href={n.href} aria-current={isCurrent(n.href) ? 'page' : undefined}>{n.label}</Link>)}
          <button type="button" className="navbtn" onClick={cycle} aria-label={`Theme: ${theme}. Click to change.`}>Theme: {theme}</button>
        </div>
        <div className="foot">Progress is saved in this browser only. Export it in Settings.</div>
      </nav>
      <main id="content">{children}</main>
    </div>
  )
}
