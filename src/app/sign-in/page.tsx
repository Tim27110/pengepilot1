import { redirect } from 'next/navigation'
import { currentPageUser } from '../../lib/page-auth'
import { readAuthConfig } from '../../lib/auth-config'
import { SignInButton } from '../../components/AuthControls'

export const dynamic = 'force-dynamic'

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams
  if (await currentPageUser()) redirect('/')
  const configured = readAuthConfig() !== null
  return <main className="auth-shell">
    <section className="card auth-card">
      <div className="logo">PengePilot<span className="logo-period">.</span></div>
      <h1>Logg inn</h1>
      <p className="muted">Dine registrerte transaksjoner er knyttet til din konto.</p>
      {!configured ? <p className="insight-note" role="status">Innlogging er ikke konfigurert ennå.</p> : <>
        <p className="small">PengePilot er foreløpig kun tilgjengelig for inviterte testbrukere.</p>
        {error && <p className="form-error" role="alert">Innloggingen ble ikke godkjent. Kontroller at du bruker den inviterte kontoen.</p>}
        <SignInButton />
      </>}
      <p className="small">Bruk kun testdata. Du skal aldri oppgi bankpassord eller BankID til PengePilot.</p>
    </section>
  </main>
}
