import { getPrisma } from '../../../../lib/prisma'
import { authorizeApi, privateJson } from '../../../../lib/api-auth'
import { patchTransactionSchema, transactionSelect, validCategory } from '../../../../lib/transaction-validation'
import { z } from 'zod'
import { Prisma } from '../../../../generated/prisma/client'

export const dynamic = 'force-dynamic'
type Context = { params: Promise<{ id: string }> }
const notFound = () => privateJson({ error: 'Transaksjonen ble ikke funnet' }, 404)
const isMissing = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2025'

export async function GET(request: Request, { params }: Context) {
  const access = await authorizeApi(request)
  if ('response' in access) return access.response
  const { id } = await params
  try {
    const tx = await getPrisma().mockTransaction.findUnique({
      where: { id, userId: access.userId }, select: transactionSelect,
    })
    return tx ? privateJson(tx) : notFound()
  } catch {
    return privateJson({ error: 'Kunne ikke hente transaksjonen' }, 500)
  }
}

export async function PATCH(request: Request, { params }: Context) {
  const access = await authorizeApi(request)
  if ('response' in access) return access.response
  const { id } = await params
  try {
    const parsed = patchTransactionSchema.parse(await request.json())
    const where = { id, userId: access.userId }
    if (parsed.category !== undefined) {
      const existing = await getPrisma().mockTransaction.findUnique({ where, select: { type: true } })
      if (!existing) return notFound()
      if (!validCategory(existing.type, parsed.category)) return privateJson({ error: 'Ugyldig kategori.' }, 400)
    }
    const { date, ...fields } = parsed
    const data = { ...fields, ...(date === undefined ? {} : { occurredAt: new Date(`${date}T00:00:00`) }) }
    // The owner check is part of the write itself (not merely a previous read).
    const updated = await getPrisma().mockTransaction.update({ where, data, select: transactionSelect })
    return privateJson(updated)
  } catch (error) {
    if (isMissing(error)) return notFound()
    if (error instanceof z.ZodError || error instanceof SyntaxError) return privateJson({ error: 'Ugyldige transaksjonsdata.' }, 400)
    return privateJson({ error: 'Kunne ikke oppdatere transaksjonen' }, 500)
  }
}

export async function DELETE(request: Request, { params }: Context) {
  const access = await authorizeApi(request)
  if ('response' in access) return access.response
  const { id } = await params
  try {
    await getPrisma().mockTransaction.delete({ where: { id, userId: access.userId } })
    return privateJson({ ok: true })
  } catch (error) {
    if (isMissing(error)) return notFound()
    return privateJson({ error: 'Kunne ikke slette transaksjonen' }, 500)
  }
}
