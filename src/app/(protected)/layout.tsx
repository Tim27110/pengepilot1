import { requirePageUser } from '../../lib/page-auth'
import { SignOutButton } from '../../components/AuthControls'
import AppShell from '../../components/AppShell'

export const dynamic = 'force-dynamic'

export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  await requirePageUser()
  return <AppShell action={<SignOutButton/>}>{children}</AppShell>
}
