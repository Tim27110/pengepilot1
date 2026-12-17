import Link from 'next/link'
import { notFound } from 'next/navigation'
import DashboardView from '../../components/DashboardView'
import { formatDate, formatNok } from '../../lib/finance'
import type { FinancialTransaction } from '../../lib/financial-summary'
import { isVisualPreviewEnabled } from '../../lib/visual-preview'

export const dynamic = 'force-dynamic'
export const metadata = { robots: { index: false, follow: false } }

function makeExamples(now: Date): FinancialTransaction[] {
  return Array.from({ length: 6 }, (_, month) => {
    const date = new Date(now.getFullYear(), now.getMonth() - month, 1)
    return [
      { description: 'Eksempelinntekt', amount: 2900000 + month * 25000, type: 'income', category: 'Inntekt' },
      { description: 'Eksempelhusleie', amount: 1100000, type: 'expense', category: 'Bolig' },
      { description: 'Eksempelmat', amount: 340000 + month * 17000, type: 'expense', category: 'Mat' },
      { description: 'Eksempeltransport', amount: 90000 + month * 5000, type: 'expense', category: 'Transport' },
      { description: 'Eksempelfritid', amount: 120000 + month * 12000, type: 'expense', category: 'Fritid' },
    ].map((entry, index) => ({ ...entry, id: `example-${month}-${index}`, occurredAt: date }))
  }).flat()
}

export default function DesignPreviewPage() {
  if (!isVisualPreviewEnabled()) notFound()
  const now = new Date()
  const transactions = makeExamples(now)
  return <main className="app">
    <header className="top">
      <Link className="logo" href="/design-preview">PengePilot<span className="logo-period">.</span></Link>
      <Link className="text-link" href="/sign-in">Se innlogging</Link>
    </header>
    <nav className="nav" aria-label="Forhåndsvisning"><Link href="/design-preview">Oversikt</Link></nav>
    <section className="card panel preview-notice" aria-label="Eksempeldata">
      <h2>Lukket designforhåndsvisning</h2>
      <p className="muted">Alle beløp nedenfor er oppdiktede. Ingen database, banktilkobling, innlogging eller lagring er aktivert i denne visningen.</p>
    </section>
    <DashboardView preview transactions={transactions} now={now} recentTransactions={
      <div className="transaction-list">{transactions.slice(0, 6).map(item =>
        <article className="tx-row" key={item.id}>
          <div className="tx-details"><strong>{item.description}</strong><span className="small">{formatDate(item.occurredAt)} · {item.category}</span></div>
          <div className="tx-amount"><strong className={item.type === 'income' ? 'positive' : ''}>{item.type === 'income' ? '+' : '−'}{formatNok(item.amount)}</strong></div>
        </article>
      )}</div>
    } />
    <footer className="app-footer">Kun visuell gjennomgang av PengePilot. Ekte data krever innlogging.</footer>
  </main>
}
