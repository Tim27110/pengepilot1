import DashboardView from '../../components/DashboardView'
import TransactionList from '../../components/TransactionList'
import { getFinancialTransactions } from '../../lib/financial-summary'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const transactions = await getFinancialTransactions()
  return <DashboardView transactions={transactions} now={new Date()} recentTransactions={<TransactionList limit={6} />} />
}
