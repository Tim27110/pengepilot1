import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Prisma } from '../src/generated/prisma/client'
import { GET, PATCH, DELETE } from '../src/app/api/transactions/[id]/route'
import { POST } from '../src/app/api/transactions/route'

const mock = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  create: vi.fn(),
}))
vi.mock('../src/lib/prisma', () => ({ getPrisma: () => ({ mockTransaction: mock }) }))

const id = 'test-id'
const testTx = { id, description: 'Test', amount: 12345, type: 'expense', category: 'Mat', occurredAt: new Date(2026, 0, 1) }
const context = () => ({ params: Promise.resolve({ id }) })
const request = (method: string, body?: unknown) => new Request('http://localhost/api/transactions/test-id', {
  method,
  ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
})

beforeEach(() => { vi.resetAllMocks() })

describe('transaction endpoints (mock database)', () => {
  it('awaits Next.js route parameters for GET and returns the requested transaction', async () => {
    mock.findUnique.mockResolvedValue(testTx)
    const response = await GET(request('GET'), context())
    expect(response.status).toBe(200)
    expect(mock.findUnique).toHaveBeenCalledWith({ where: { id } })
    expect((await response.json()).id).toBe(id)
  })
  it('returns 404 if the transaction is missing', async () => {
    mock.findUnique.mockResolvedValue(null)
    expect((await GET(request('GET'), context())).status).toBe(404)
  })
  it('awaits the id and updates the amount in øre', async () => {
    mock.update.mockResolvedValue({ ...testTx, amount: 999 })
    const response = await PATCH(request('PATCH', { amount: 999 }), context())
    expect(response.status).toBe(200)
    expect(mock.update).toHaveBeenCalledWith({ where: { id }, data: { amount: 999 } })
  })
  it('rejects negative amounts without writing to the database', async () => {
    const response = await PATCH(request('PATCH', { amount: -1 }), context())
    expect(response.status).toBe(400)
    expect(mock.update).not.toHaveBeenCalled()
  })
  it('maps Prisma record-not-found to HTTP 404', async () => {
    mock.delete.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Record missing', { code: 'P2025', clientVersion: '7.10.1' }))
    const response = await DELETE(request('DELETE'), context())
    expect(response.status).toBe(404)
    expect(mock.delete).toHaveBeenCalledWith({ where: { id } })
  })
  it('rejects mismatched income/expense categories without writing', async () => {
    const response = await POST(request('POST', { description: 'Test', amount: 100, type: 'expense', category: 'Inntekt' }))
    expect(response.status).toBe(400)
    expect(mock.create).not.toHaveBeenCalled()
  })
  it('creates a valid manual transaction without changing øre', async () => {
    mock.create.mockResolvedValue(testTx)
    const response = await POST(request('POST', { description: testTx.description, amount: testTx.amount, type: testTx.type, category: testTx.category, date: '2026-01-01' }))
    expect(response.status).toBe(201)
    expect(mock.create).toHaveBeenCalledWith({ data: { description: testTx.description, amount: testTx.amount, type: testTx.type, category: testTx.category, occurredAt: testTx.occurredAt } })
  })
})
