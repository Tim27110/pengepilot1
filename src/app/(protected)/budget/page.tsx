import BudgetView from '../../../components/BudgetView'
import { getFinancialTransactions } from '../../../lib/financial-summary'

export const dynamic = 'force-dynamic'

export default async function BudgetPage() {
  return <BudgetView transactions={await getFinancialTransactions()} />
}
