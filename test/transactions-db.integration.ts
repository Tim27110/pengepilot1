import { randomUUID } from 'node:crypto'
import { afterAll, describe, expect, it } from 'vitest'
import { GET as list, POST } from '../src/app/api/transactions/route'
import { GET, PATCH, DELETE } from '../src/app/api/transactions/[id]/route'
import { getPrisma } from '../src/lib/prisma'

// Never execute a database test against a hosted or production database.
for (const name of ['DATABASE_URL', 'DIRECT_URL'] as const) {
  const url = new URL(process.env[name] ?? 'postgresql://invalid.invalid/invalid')
  if (
    process.env.PENGEPILOT_DB_TEST !== '1' ||
    url.protocol !== 'postgresql:' ||
    !['localhost', '127.0.0.1'].includes(url.hostname) ||
    url.port !== '5432' ||
    url.pathname !== '/pengepilot_test' ||
    url.username !== 'postgres' ||
    url.search !== ''
  ) throw new Error('Database integration tests require the isolated local pengepilot_test database.')
}

afterAll(async () => { await getPrisma().$disconnect() })

const request = (method: string, body?: unknown) => new Request('http://localhost/api/transactions', {
  method,
  ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
})

describe('manual transactions against isolated PostgreSQL', () => {
  it('creates, lists, retrieves, updates and deletes the same transaction', async () => {
    const description = 'CI test ' + randomUUID()
    let id: string | undefined
    try {
      const created = await POST(request('POST', {
        description, amount: 12345, category: 'Mat', type: 'expense', date: '2026-01-01',
      }))
      expect(created.status).toBe(201)
      const item = await created.json()
      id = item.id
      expect(item).toMatchObject({ description, amount: 12345, category: 'Mat' })
      const context = { params: Promise.resolve({ id: item.id as string }) }
      const listed = await list()
      expect(listed.status).toBe(200)
      expect(await listed.json()).toEqual(expect.arrayContaining([expect.objectContaining({ id, amount: 12345 })]))
      const updated = await PATCH(request('PATCH', { amount: 23456 }), context)
      expect(updated.status).toBe(200)
      expect((await updated.json()).amount).toBe(23456)
      const retrieved = await GET(request('GET'), context)
      expect(retrieved.status).toBe(200)
      expect((await retrieved.json()).amount).toBe(23456)
      expect((await DELETE(request('DELETE'), context)).status).toBe(200)
      expect((await GET(request('GET'), context)).status).toBe(404)
      expect((await PATCH(request('PATCH', { amount: 999 }), context)).status).toBe(404)
      expect((await DELETE(request('DELETE'), context)).status).toBe(404)
    } finally {
      // Only remove the record this test created (if an assertion interrupted the normal DELETE).
      if (id) await getPrisma().mockTransaction.deleteMany({ where: { id, description } })
    }
  })
})
