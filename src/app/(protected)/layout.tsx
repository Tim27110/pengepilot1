import Link from 'next/link'
import { requirePageUser } from '../../lib/page-auth'
import { SignOutButton } from '../../components/AuthControls'

export const dynamic = 'force-dynamic'

const navigation = [
  { href: '/', label: 'Oversikt' },
  { href: '/transactions', label: 'Transaksjoner' },
  { href: '/budget', label: 'Budsjett' },
  { href: '/goals', label: 'Mål' },
  { href: '/analytics', label: 'Analyse' },
  { href: '/coach', label: 'Coach' },
  { href: '/bank', label: 'Bank' },
  { href: '/settings', label: 'Innstillinger' },
]

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  await requirePageUser()
  return (
    <main className="app">
      <header className="top">
        <Link className="logo" href="/">PengePilot<span className="logo-period">.</span></Link>
        <SignOutButton />
      </header>
      <nav className="nav" aria-label="Hovedmeny">
        {navigation.map((item) => <Link href={item.href} key={item.href}>{item.label}</Link>)}
      </nav>
      {children}
      <footer className="app-footer">Oversikten bygger på registrerte transaksjoner. Banktilkobling er ikke aktivert.</footer>
    </main>
  )
}
