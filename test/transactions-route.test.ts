import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Prisma } from '../src/generated/prisma/client'
import { GET, PATCH, DELETE } from '../src/app/api/transactions/[id]/route'
import { POST, GET as list } from '../src/app/api/transactions/route'
import { transactionSelect as select } from '../src/lib/transaction-validation'

const mock = vi.hoisted(() => ({
  findUnique: vi.fn(), findMany: vi.fn(), update: vi.fn(), delete: vi.fn(), create: vi.fn(),
  authenticatedUser: vi.fn(),
}))
vi.mock('../src/lib/prisma', () => ({ getPrisma: () => ({ mockTransaction: mock }) }))
vi.mock('../src/lib/auth', () => ({ getAuthenticatedUser: mock.authenticatedUser }))
vi.mock('../src/lib/auth-config', () => ({ isTrustedMutationOrigin: (headers: Headers) => headers.get('origin') === 'http://localhost' }))

const id = 'test-id'
const userId = 'user-a'
const testTx = { id, description: 'Test', amount: 12345, type: 'expense', category: 'Mat', occurredAt: new Date(2026, 0, 1) }
const context = () => ({ params: Promise.resolve({ id }) })
const request = (method: string, body?: unknown, origin = 'http://localhost') => new Request('http://localhost/api/transactions/test-id', {
  method, headers: { Origin: origin, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
})

beforeEach(() => {
  vi.resetAllMocks()
  mock.authenticatedUser.mockResolvedValue({ id: userId })
})

describe('transaction endpoints (mock database)', () => {
  it('checks owner before reading a single transaction', async () => {
    mock.findUnique.mockResolvedValue(testTx)
    const response = await GET(request('GET'), context())
    expect(response.status).toBe(200)
    expect(mock.findUnique).toHaveBeenCalledWith({ where: { id, userId }, select })
    expect((await response.json()).id).toBe(id)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
  })
  it('filters list by owner', async () => {
    mock.findMany.mockResolvedValue([])
    expect((await list(request('GET'))).status).toBe(200)
    expect(mock.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { userId }, select }))
  })
  it('returns 404 if the transaction is missing', async () => {
    mock.findUnique.mockResolvedValue(null)
    expect((await GET(request('GET'), context())).status).toBe(404)
  })
  it('includes the authenticated owner in the actual edit query', async () => {
    mock.update.mockResolvedValue({ ...testTx, amount: 999 })
    const response = await PATCH(request('PATCH', { amount: 999 }), context())
    expect(response.status).toBe(200)
    expect(mock.update).toHaveBeenCalledWith({ where: { id, userId }, data: { amount: 999 }, select })
  })
  it('rejects negative amounts without writing', async () => {
    expect((await PATCH(request('PATCH', { amount: -1 }), context())).status).toBe(400)
    expect(mock.update).not.toHaveBeenCalled()
  })
  it('maps missing/foreign record to 404 and includes owner in the actual delete', async () => {
    mock.delete.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Record missing', { code: 'P2025', clientVersion: '7.10.1' }))
    expect((await DELETE(request('DELETE'), context())).status).toBe(404)
    expect(mock.delete).toHaveBeenCalledWith({ where: { id, userId } })
  })
  it('rejects mismatched categories without creating', async () => {
    expect((await POST(request('POST', { description: 'Test', amount: 100, type: 'expense', category: 'Inntekt' }))).status).toBe(400)
    expect(mock.create).not.toHaveBeenCalled()
  })
  it('creates a transaction using only the session owner', async () => {
    mock.create.mockResolvedValue(testTx)
    const response = await POST(request('POST', { description: testTx.description, amount: testTx.amount, type: testTx.type, category: testTx.category, date: '2026-01-01' }))
    expect(response.status).toBe(201)
    expect(mock.create).toHaveBeenCalledWith({ data: { userId, description: testTx.description, amount: testTx.amount, type: testTx.type, category: testTx.category, occurredAt: new Date('2026-01-01T00:00:00') }, select })
  })
  it('rejects injected userId in create and edit payloads', async () => {
    expect((await POST(request('POST', { ...testTx, userId: 'user-b' }))).status).toBe(400)
    expect((await PATCH(request('PATCH', { amount: 99, userId: 'user-b' }), context())).status).toBe(400)
    expect(mock.create).not.toHaveBeenCalled()
    expect(mock.update).not.toHaveBeenCalled()
  })
  it('rejects anonymous reads and writes before hitting the database', async () => {
    mock.authenticatedUser.mockResolvedValue(null)
    for (const response of await Promise.all([list(request('GET')), GET(request('GET'), context()), POST(request('POST', {})), PATCH(request('PATCH', {}), context()), DELETE(request('DELETE'), context())])) {
      expect(response.status).toBe(401)
    }
    for (const op of [mock.findMany, mock.findUnique, mock.create, mock.update, mock.delete]) expect(op).not.toHaveBeenCalled()
  })
  it('rejects cross-origin mutations before hitting the database', async () => {
    expect((await DELETE(request('DELETE', undefined, 'https://untrusted.invalid'), context())).status).toBe(403)
    expect(mock.delete).not.toHaveBeenCalled()
  })
  it('fails closed if session lookup is unavailable', async () => {
    mock.authenticatedUser.mockRejectedValue(new Error('database unavailable'))
    expect((await list(request('GET'))).status).toBe(503)
    expect(mock.findMany).not.toHaveBeenCalled()
  })
})
