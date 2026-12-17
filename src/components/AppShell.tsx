'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import type { ReactNode } from 'react'
import { Suspense } from 'react'

const navigation = [
  { href: '/', label: 'Oversikt', icon: 'home' },
  { href: '/transactions', label: 'Transaksjoner', icon: 'transactions' },
  { href: '/budget', label: 'Budsjett', icon: 'budget' },
  { href: '/goals', label: 'Mål', icon: 'goals' },
  { href: '/analytics', label: 'Analyse', icon: 'analytics' },
  { href: '/coach', label: 'Coach', icon: 'coach' },
  { href: '/bank', label: 'Bank', icon: 'bank' },
  { href: '/settings', label: 'Innstillinger', icon: 'settings' },
] as const

type Icon = typeof navigation[number]['icon'] | 'more' | 'up' | 'down' | 'wallet'
export function PilotIcon({ icon, className }: { icon: Icon; className?: string }) {
  const paths: Record<Icon, ReactNode> = {
    home: <><path d="M3 10 12 3l9 7v10H3z"/><path d="M9 20v-7h6v7"/></>,
    transactions: <><path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/></>,
    budget: <><path d="M12 3v9h9A9 9 0 1 1 12 3Z"/><path d="M15 3a9 9 0 0 1 6 6h-6z"/></>,
    goals: <><path d="M5 21V3m0 2c5-4 9 4 15 0v11c-6 4-10-4-15 0"/></>,
    analytics: <><path d="M4 20V11M9 20V6m6 14v-9m5 9V3"/></>,
    coach: <><path d="M12 3 14.5 9.5 21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/></>,
    bank: <><path d="m3 9 9-6 9 6H3zm2 10h14M7 10v7m5-7v7m5-7v7m-14 4h18"/></>,
    settings: <><circle cx="12" cy="12" r="3"/><path d="m9 3 6 0 1 3 3 1 2 5-2 5-3 1-1 3H9l-1-3-3-1-2-5 2-5 3-1z"/></>,
    more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
    up: <><path d="M12 20V4m-6 6 6-6 6 6"/></>,
    down: <><path d="M12 4v16m-6-6 6 6 6-6"/></>,
    wallet: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M21 10h-6v4h6"/></>,
  }
  return <svg aria-hidden="true" className={className} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{paths[icon]}</svg>
}

function Brand({ href }: { href: string }) {
  return <Link className="pilot-brand" href={href}><span className="pilot-leaf" aria-hidden="true"/><span>PengePilot</span></Link>
}

function ShellContent({ children, preview, action }: { children: ReactNode; preview: boolean; action: ReactNode }) {
  const path = usePathname()
  const section = useSearchParams().get('section') ?? '/'
  const links = preview ? navigation.filter(item => ['/', '/transactions', '/budget', '/coach'].includes(item.href)) : navigation
  const target = (href: string) => preview ? href === '/' ? '/design-preview' : '/design-preview?section=' + encodeURIComponent(href) : href
  const active = (href: string) => preview ? section === href : href === '/' ? path === '/' : path === href || path.startsWith(href + '/')
  const renderLink = (item: typeof navigation[number]) => (
    <Link key={item.href} href={target(item.href)} aria-current={active(item.href) ? 'page' : undefined} className="pilot-nav-link">
      <PilotIcon icon={item.icon}/><span>{item.label}</span>
    </Link>
  )
  const mainLinks = links.filter(item => ['/', '/transactions', '/budget', '/coach'].includes(item.href))
  const moreLinks = links.filter(item => !mainLinks.includes(item))
  return <div className="pilot-shell">
    <a className="skip-content" href="#pilot-main">Hopp til innhold</a>
    <aside className="pilot-sidebar">
      <Brand href={target('/')}/>
      <nav className="pilot-desktop-nav" aria-label="Hovedmeny">{links.map(renderLink)}</nav>
      <div className="pilot-sidebar-bottom">{action}<span className="small">{preview ? 'Lukket designvisning' : 'Banktilkobling ikke aktiv'}</span></div>
    </aside>
    <header className="pilot-mobile-header"><Brand href={target('/')}/>{action}</header>
    <main className="pilot-main" id="pilot-main">
      {preview && <div className="pilot-preview-banner" role="note"><strong>Eksempeldata</strong><span>Alle beløp nedenfor er oppdiktede. Ingen lagring eller banktilkobling.</span></div>}
      {children}
      <footer className="app-footer">{preview ? 'Kun visuell gjennomgang. Ekte data krever innlogging.' : 'Registrerte transaksjoner, ikke banksaldo. Banktilkobling er ikke aktivert.'}</footer>
    </main>
    <nav className="pilot-mobile-nav" aria-label="Hovedmeny på mobil">
      {mainLinks.map(renderLink)}
      {!preview && <details className="pilot-more"><summary><PilotIcon icon="more"/><span>Mer</span></summary><div className="pilot-more-menu">{moreLinks.map(renderLink)}</div></details>}
    </nav>
  </div>
}

export default function AppShell({ children, preview = false, action }: { children: ReactNode; preview?: boolean; action: ReactNode }) {
  return <Suspense fallback={<main className="app">{children}</main>}><ShellContent preview={preview} action={action}>{children}</ShellContent></Suspense>
}
