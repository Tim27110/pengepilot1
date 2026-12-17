import Link from 'next/link'
import { notFound } from 'next/navigation'
import DashboardView from '../../components/DashboardView'
import AppShell from '../../components/AppShell'
import BudgetView from '../../components/BudgetView'
import CoachView from '../../components/CoachView'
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

export default async function DesignPreviewPage({ searchParams }: {searchParams: Promise<{section?: string; type?: string}>}) {
  if (!isVisualPreviewEnabled()) notFound()
  const now = new Date()
  const transactions = makeExamples(now)
  const { section, type } = await searchParams
  const list = (items: FinancialTransaction[]) => <div className="transaction-list">{items.map(item =>
    <article className="tx-row" key={item.id}>
      <div className="tx-details"><strong>{item.description}</strong><span className="small">{formatDate(item.occurredAt)} · {item.category}</span></div>
      <div className="tx-amount"><strong className={item.type === 'income' ? 'positive' : ''}>{item.type === 'income' ? '+' : '−'}{formatNok(item.amount)}</strong></div>
    </article>
  )}</div>
  return <AppShell preview action={<Link className="text-link" href="/sign-in">Se innlogging</Link>}>
    {section === '/budget' ? <BudgetView transactions={transactions} now={now}/> : section === '/coach' ? <CoachView transactions={transactions} now={now}/> :
      section === '/transactions' ? <div className="transactions-page">
        <header className="page-heading"><div><h1>Transaksjoner</h1><p className="muted">Oversikt over oppdiktede inntekter og utgifter.</p></div></header>
        <section className="card panel">
          <div className="pilot-filter" aria-label="Filtrer eksempeltransaksjoner">
            {[['all','Alle'],['income','Inntekter'],['expense','Utgifter']].map(([key,label]) => <Link key={key} href={`/design-preview?section=%2Ftransactions&type=${key}`} aria-current={(type || 'all') === key ? 'page' : undefined}>{label}</Link>)}
          </div>
          {list(transactions.filter(item => !type || type === 'all' || item.type === type))}
        </section>
      </div> : <DashboardView preview transactions={transactions} now={now} recentTransactions={list(transactions.slice(0, 6))}/>}
  </AppShell>
}
