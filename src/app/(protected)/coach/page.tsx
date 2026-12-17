import CoachView from '../../../components/CoachView'
import { getFinancialTransactions } from '../../../lib/financial-summary'

export const dynamic = 'force-dynamic'

export default async function CoachPage() {
  return <CoachView transactions={await getFinancialTransactions()} />
}
