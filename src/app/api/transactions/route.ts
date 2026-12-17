import { getPrisma } from '../../../lib/prisma'
import { authorizeApi, privateJson } from '../../../lib/api-auth'
import { createTransactionSchema, transactionSelect } from '../../../lib/transaction-validation'
import { z } from 'zod'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const access = await authorizeApi(request)
  if ('response' in access) return access.response
  try {
    const list = await getPrisma().mockTransaction.findMany({
      where: { userId: access.userId },
      orderBy: [{ occurredAt: 'desc' }, { createdAt: 'desc' }],
      select: transactionSelect,
    })
    return privateJson(list)
  } catch {
    return privateJson({ error: 'Kunne ikke hente transaksjoner' }, 500)
  }
}

export async function POST(request: Request) {
  const access = await authorizeApi(request)
  if ('response' in access) return access.response
  try {
    const parsed = createTransactionSchema.parse(await request.json())
    const occurredAt = parsed.date ? new Date(`${parsed.date}T00:00:00`) : new Date()
    const created = await getPrisma().mockTransaction.create({
      data: {
        userId: access.userId,
        description: parsed.description,
        amount: parsed.amount,
        type: parsed.type,
        category: parsed.category,
        occurredAt,
      },
      select: transactionSelect,
    })
    return privateJson(created, 201)
  } catch (error) {
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      return privateJson({ error: 'Ugyldige transaksjonsdata.' }, 400)
    }
    return privateJson({ error: 'Kunne ikke lagre transaksjon' }, 500)
  }
}
