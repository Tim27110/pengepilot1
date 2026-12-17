import { NextResponse } from 'next/server'
import { getPrisma } from '../../../../lib/prisma'
import { z } from 'zod'
import { Prisma } from '../../../../generated/prisma/client'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }){
  const { id } = await params
  try {
    const tx = await getPrisma().mockTransaction.findUnique({ where: { id } })
    if (!tx) return NextResponse.json({ error: 'Transaksjonen ble ikke funnet' }, { status: 404 })
    return NextResponse.json(tx)
  } catch (e) {
    console.error('GET /api/transactions/[id] error:', e)
    return NextResponse.json({ error: 'Kunne ikke hente transaksjonen' }, { status: 500 })
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }>}){
  try{
    const { id } = await params
    const body = await req.json()
    const parsed = z.object({ description: z.string().optional(), amount: z.number().int().positive().optional(), category: z.string().optional(), date: z.string().optional() }).parse(body)

    const data: Prisma.MockTransactionUpdateInput = {}
    if (parsed.description !== undefined) data.description = parsed.description
    if (parsed.amount !== undefined) data.amount = parsed.amount
    if (parsed.category !== undefined) data.category = parsed.category
    if (parsed.date !== undefined) data.occurredAt = new Date(parsed.date)

    try {
      const updated = await getPrisma().mockTransaction.update({ where: { id }, data })
      return NextResponse.json(updated)
    } catch (dbErr) {
      // Prisma throws a known error code for "Record to update not found." (P2025)
      if (dbErr instanceof Prisma.PrismaClientKnownRequestError && dbErr.code === 'P2025') {
        return NextResponse.json({ error: 'Transaksjonen ble ikke funnet' }, { status: 404 })
      }
      console.error('PATCH /api/transactions/[id] DB error:', dbErr)
      return NextResponse.json({ error: 'Kunne ikke oppdatere transaksjonen' }, { status: 500 })
    }
  }catch(e){
    if (e instanceof z.ZodError) {
      return NextResponse.json({ error: e.issues[0]?.message ?? 'Ugyldige transaksjonsdata.' }, { status: 400 })
    }
    console.error('PATCH /api/transactions/[id] error:', e)
    return NextResponse.json({ error: 'Ugyldig forespørsel' }, { status: 400 })
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }){
  const { id } = await params
  try {
    try {
      await getPrisma().mockTransaction.delete({ where: { id } })
      return NextResponse.json({ ok: true })
    } catch (dbErr) {
      if (dbErr instanceof Prisma.PrismaClientKnownRequestError && dbErr.code === 'P2025') {
        return NextResponse.json({ error: 'Transaksjonen ble ikke funnet' }, { status: 404 })
      }
      console.error('DELETE /api/transactions/[id] DB error:', dbErr)
      return NextResponse.json({ error: 'Kunne ikke slette transaksjonen' }, { status: 500 })
    }
  } catch (e) {
    console.error('DELETE /api/transactions/[id] error:', e)
    return NextResponse.json({ error: 'Kunne ikke slette transaksjonen' }, { status: 500 })
  }
}
