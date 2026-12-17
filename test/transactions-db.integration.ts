import { randomUUID, randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { betterAuth } from 'better-auth'
import { testUtils } from 'better-auth/plugins'
import { Pool } from 'pg'
import { GET as list, POST } from '../src/app/api/transactions/route'
import { GET, PATCH, DELETE } from '../src/app/api/transactions/[id]/route'
import { POST as authPost } from '../src/app/api/auth/[...all]/route'
import { buildAuthOptions } from '../src/lib/auth'
import { readAuthConfig } from '../src/lib/auth-config'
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

const unique = randomUUID()
const origin = 'http://localhost:3000'
const emailA = `a-${unique}@example.invalid`
const emailB = `b-${unique}@example.invalid`
// Random isolated configuration for the auth test instance. No actual Google
// credentials or provider network call. Production uses no test plugin.
process.env.BETTER_AUTH_SECRET = randomBytes(48).toString('hex')
process.env.BETTER_AUTH_URL = origin
process.env.GOOGLE_CLIENT_ID = 'synthetic-test-client'
process.env.GOOGLE_CLIENT_SECRET = randomBytes(32).toString('hex')
process.env.PENGEPILOT_ALLOWED_EMAILS = [emailA, emailB].join(',')

const prisma = getPrisma()
const testAuth = betterAuth({ ...buildAuthOptions(readAuthConfig()!), plugins: [testUtils()] })

let userA: string
let userB: string
let headersA: Headers
let headersB: Headers
let sessionA: string
const createdUserIds: string[] = []

beforeAll(async () => {
  const { test } = await testAuth.$context
  const a = await test.saveUser(test.createUser({ email: emailA, emailVerified: true }))
  createdUserIds.push(a.id); userA = a.id
  const b = await test.saveUser(test.createUser({ email: emailB, emailVerified: true }))
  createdUserIds.push(b.id); userB = b.id
  const loginA = await test.login({ userId: userA })
  headersA = loginA.headers
  sessionA = loginA.session.id
  headersB = await test.getAuthHeaders({ userId: userB })
})

afterAll(async () => {
  try {
    if (createdUserIds.length) {
      // Clean up only records owned by these unique synthetic accounts.
      await prisma.mockTransaction.deleteMany({ where: { userId: { in: createdUserIds } } })
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } })
    }
  } finally { await prisma.$disconnect() }
})

function request(method: string, authHeaders?: Headers, body?: unknown, requestOrigin = origin, path = '/api/transactions') {
  const headers = new Headers(authHeaders)
  if (method !== 'GET') headers.set('origin', requestOrigin)
  if (body !== undefined) headers.set('content-type', 'application/json')
  return new Request(origin + path, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }) })
}
const context = (id: string) => ({ params: Promise.resolve({ id }) })
const payload = (description: string) => ({ description, amount: 12345, category: 'Mat', type: 'expense', date: '2026-01-01' })

describe('real signed sessions and PostgreSQL ownership', () => {
  it('rejects anonymous and forged session cookies', async () => {
    expect((await list(request('GET'))).status).toBe(401)
    const forged = new Headers(headersA)
    forged.set('cookie', (forged.get('cookie') ?? '') + 'invalid-signature')
    expect((await list(request('GET', forged))).status).toBe(401)
    expect((await POST(request('POST', undefined, payload('Anonymous')))).status).toBe(401)
  })

  it('isolates listing, single read, creation, editing and deletion across two users', async () => {
    const createdA = await POST(request('POST', headersA, payload('A ' + unique)))
    const createdB = await POST(request('POST', headersB, payload('B ' + unique)))
    expect(createdA.status).toBe(201)
    expect(createdB.status).toBe(201)
    const { id: a } = await createdA.json()
    const { id: b } = await createdB.json()

    // Verify stored ownership independently, and reject a client-supplied owner.
    expect((await prisma.mockTransaction.findUniqueOrThrow({ where: { id: a } })).userId).toBe(userA)
    expect((await prisma.mockTransaction.findUniqueOrThrow({ where: { id: b } })).userId).toBe(userB)
    expect((await POST(request('POST', headersA, { ...payload('Injected'), userId: userB }))).status).toBe(400)
    expect((await PATCH(request('PATCH', headersA, { userId: userB }), context(a))).status).toBe(400)

    const aList = await list(request('GET', headersA))
    expect(aList.status).toBe(200)
    expect(aList.headers.get('cache-control')).toBe('private, no-store')
    expect((await aList.json()).map((x: { id: string }) => x.id)).toEqual([a])
    expect((await (await list(request('GET', headersB))).json()).map((x: { id: string }) => x.id)).toEqual([b])

    expect((await GET(request('GET', headersA), context(b))).status).toBe(404)
    expect((await PATCH(request('PATCH', headersA, { amount: 1 }), context(b))).status).toBe(404)
    expect((await DELETE(request('DELETE', headersA), context(b))).status).toBe(404)
    expect((await GET(request('GET', headersB), context(a))).status).toBe(404)
    expect((await DELETE(request('DELETE', headersB), context(a))).status).toBe(404)
    expect((await prisma.mockTransaction.findUniqueOrThrow({ where: { id: b } })).amount).toBe(12345)

    expect((await DELETE(request('DELETE', headersA, undefined, 'https://untrusted.invalid'), context(a))).status).toBe(403)
    const edited = await PATCH(request('PATCH', headersA, { amount: 23456 }), context(a))
    expect(edited.status).toBe(200)
    expect((await edited.json()).amount).toBe(23456)
    expect((await GET(request('GET', headersA), context(a))).status).toBe(200)
    expect((await DELETE(request('DELETE', headersA), context(a))).status).toBe(200)
    expect((await GET(request('GET', headersA), context(a))).status).toBe(404)
    expect((await DELETE(request('DELETE', headersB), context(b))).status).toBe(200)
  })

  it('rejects a new unowned row at the database layer', async () => {
    await expect(prisma.mockTransaction.create({ data: {
      description: 'No owner ' + unique, amount: 1, category: 'Mat', type: 'expense', occurredAt: new Date(),
    } })).rejects.toThrow()
  })

  it('rejects a session after removing its user from the invitation list', async () => {
    process.env.PENGEPILOT_ALLOWED_EMAILS = emailB
    try {
      expect((await list(request('GET', headersA))).status).toBe(401)
      expect((await list(request('GET', headersB))).status).toBe(200)
    } finally {
      process.env.PENGEPILOT_ALLOWED_EMAILS = [emailA, emailB].join(',')
    }
  })

  it('rejects an expired signed session', async () => {
    const { test } = await testAuth.$context
    const expired = await test.login({ userId: userB })
    await prisma.session.update({ where: { id: expired.session.id }, data: { expiresAt: new Date(0) } })
    expect((await list(request('GET', expired.headers))).status).toBe(401)
  })

  it('starts Google OAuth with state and PKCE without following the external redirect', async () => {
    const extraScopes = await authPost(request('POST', undefined, { provider: 'google', scopes: ['https://www.googleapis.com/auth/drive'] }, origin, '/api/auth/sign-in/social'))
    expect(extraScopes.status).toBe(400)
    const response = await authPost(request('POST', undefined, { provider: 'google', callbackURL: '/' }, origin, '/api/auth/sign-in/social'))
    expect(response.status).toBe(200)
    const result = await response.json()
    const redirect = new URL(result.url)
    expect(redirect.origin).toBe('https://accounts.google.com')
    expect(redirect.searchParams.get('state')).toBeTruthy()
    expect(redirect.searchParams.get('code_challenge')).toBeTruthy()
    expect(redirect.searchParams.get('code_challenge_method')).toBe('S256')
    expect(redirect.searchParams.get('redirect_uri')).toBe(origin + '/api/auth/callback/google')
    expect(new Set(redirect.searchParams.get('scope')?.split(' '))).toEqual(new Set(['openid', 'email', 'profile']))
    expect(response.headers.getSetCookie().some(value => /httponly/i.test(value))).toBe(true)
  })

  it('revokes a signed session through the real sign-out endpoint', async () => {
    expect((await list(request('GET', headersA))).status).toBe(200)
    const response = await authPost(request('POST', headersA, {}, origin, '/api/auth/sign-out'))
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('private, no-store')
    expect(response.headers.getSetCookie().some(value => /session_token=.*max-age=0/i.test(value))).toBe(true)
    expect(await prisma.session.findUnique({ where: { id: sessionA } })).toBeNull()
    expect((await list(request('GET', headersA))).status).toBe(401)
    expect((await list(request('GET', headersB))).status).toBe(200)
  })

  it('does not expose a password or arbitrary account management endpoint', async () => {
    expect((await authPost(request('POST', headersB, {}, origin, '/api/auth/sign-up/email'))).status).toBe(404)
    expect((await authPost(request('POST', headersB, {}, origin, '/api/auth/link-social'))).status).toBe(404)
  })
})

describe('legacy migration safety', () => {
  it('preserves pre-auth rows without assigning them to anyone', async () => {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL })
    const client = await pool.connect()
    // Disposable transactional schema in the isolated CI database; no effect
    // on the application's migration history or any existing records.
    const schema = 'migration_test_' + randomUUID().replace(/-/g, '')
    try {
      await client.query('BEGIN')
      await client.query(`CREATE SCHEMA "${schema}"`)
      await client.query(`SET LOCAL search_path TO "${schema}"`)
      await client.query(readFileSync('prisma/migrations/20261110000000_init_postgresql/migration.sql', 'utf8'))
      await client.query(`INSERT INTO "MockTransaction" ("id","description","amount","type","category","occurredAt") VALUES ('legacy','old demo',123,'expense','Mat',NOW())`)
      await client.query(readFileSync('prisma/migrations/20261217020000_auth_ownership/migration.sql', 'utf8'))
      const result = await client.query('SELECT "description","userId" FROM "MockTransaction" WHERE id = $1', ['legacy'])
      expect(result.rows).toEqual([{ description: 'old demo', userId: null }])
      const visible = await client.query('SELECT id FROM "MockTransaction" WHERE "userId" = $1', [userA])
      expect(visible.rows).toEqual([])
    } finally {
      await client.query('ROLLBACK')
      client.release()
      await pool.end()
    }
  })
})
