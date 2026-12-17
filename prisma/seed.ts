import 'dotenv/config'
import { getPrisma } from '../src/lib/prisma'

// Demo data must never be written to a hosted/shared or production database.
const url = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid.invalid/invalid')
if (process.env.NODE_ENV === 'production'
  || !['postgres:', 'postgresql:'].includes(url.protocol)
  || !['localhost', '127.0.0.1'].includes(url.hostname)
  || url.pathname !== '/pengepilot_dev'
  || url.search !== '') {
  throw new Error('Demo seed requires a local pengepilot_dev database.')
}

const prisma = getPrisma()
try {
  const email = process.env.PENGEPILOT_DEMO_OWNER_EMAIL
  if (!email) throw new Error('Specify an existing local demo account with PENGEPILOT_DEMO_OWNER_EMAIL.')
  const owner = await prisma.user.findUnique({ where: { email: email.toLowerCase() } })
  if (!owner?.emailVerified) throw new Error('A verified local demo account is required.')
  await prisma.mockTransaction.createMany({ data: [
    { userId: owner.id, description: 'Lønn', amount: 2500000, type: 'income', category: 'Inntekt', occurredAt: new Date('2026-09-01') },
    { userId: owner.id, description: 'Husleie', amount: 850000, type: 'expense', category: 'Bolig', occurredAt: new Date('2026-09-01') },
  ] })
  console.log('Seed ferdig')
} finally {
  await prisma.$disconnect()
}
