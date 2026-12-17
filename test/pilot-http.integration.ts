import { randomBytes, randomUUID } from 'node:crypto'
import { spawn, type ChildProcess } from 'node:child_process'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'
import { betterAuth } from 'better-auth'
import { testUtils } from 'better-auth/plugins'
import { expect, it } from 'vitest'
import { buildAuthOptions } from '../src/lib/auth'
import { readAuthConfig } from '../src/lib/auth-config'
import { formatNok } from '../src/lib/finance'
import { getPrisma } from '../src/lib/prisma'

// This suite launches the real built app, but can only write to the ephemeral
// localhost CI database. It never contacts Google or a hosted database.
for (const name of ['DATABASE_URL', 'DIRECT_URL'] as const) {
  const url = new URL(process.env[name] ?? 'postgresql://invalid.invalid/invalid')
  if (process.env.PENGEPILOT_DB_TEST !== '1' || url.protocol !== 'postgresql:' ||
      !['localhost', '127.0.0.1'].includes(url.hostname) || url.port !== '5432' ||
      url.pathname !== '/pengepilot_test' || url.username !== 'postgres' ||
      url.search !== '' || url.hash !== '') {
    throw new Error('Pilot HTTP tests require the isolated local pengepilot_test database.')
  }
}

// Model the HTTPS origin that a real reverse proxy would expose. All HTTP
// traffic below remains on loopback; synthetic Secure cookies are passed by
// the test client explicitly. No test plugin is enabled in the app server.
const origin = 'https://pilot.example.invalid'
const suffix = randomUUID()
const emailA = `http-a-${suffix}@example.invalid`
const emailB = `http-b-${suffix}@example.invalid`
const authEnv = {
  BETTER_AUTH_URL: origin,
  BETTER_AUTH_SECRET: randomBytes(48).toString('hex'),
  GOOGLE_CLIENT_ID: 'synthetic-http-test-client',
  GOOGLE_CLIENT_SECRET: randomBytes(32).toString('hex'),
  PENGEPILOT_ALLOWED_EMAILS: `${emailA},${emailB}`,
}
const config = readAuthConfig(authEnv)!
const prisma = getPrisma()
const fixtureAuth = betterAuth({ ...buildAuthOptions(config), plugins: [testUtils()] })

async function unusedPort(): Promise<number> {
  const socket = createServer()
  await new Promise<void>((resolve, reject) => {
    socket.once('error', reject)
    socket.listen(0, '127.0.0.1', resolve)
  })
  const address = socket.address()
  if (!address || typeof address === 'string') throw new Error('Could not reserve local test port.')
  await new Promise<void>(resolve => socket.close(() => resolve()))
  return address.port
}

async function stop(server: ChildProcess) {
  if (server.exitCode !== null || server.signalCode !== null) return
  const closed = new Promise<void>(resolve => server.once('close', () => resolve()))
  server.kill('SIGTERM')
  await Promise.race([closed, delay(3000)])
  if (server.exitCode === null && server.signalCode === null) {
    server.kill('SIGKILL')
    await closed
  }
}

async function start() {
  const port = await unusedPort()
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
    env: { ...process.env, ...authEnv, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1', VERCEL_ENV: 'preview', PENGEPILOT_VISUAL_PREVIEW: '' },
    stdio: ['ignore', 'ignore', 'ignore'],
  })
  const request = (path: string, method = 'GET', cookie?: string, body?: unknown, requestOrigin = origin) => {
    const headers = new Headers({ 'x-forwarded-proto': 'https', 'x-forwarded-host': 'pilot.example.invalid' })
    if (cookie) headers.set('cookie', cookie)
    if (method !== 'GET') headers.set('origin', requestOrigin)
    if (body !== undefined) headers.set('content-type', 'application/json')
    return fetch(`http://127.0.0.1:${port}${path}`, {
      method, headers, redirect: 'manual', signal: AbortSignal.timeout(10_000),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    })
  }
  for (let attempt = 0; attempt < 60; attempt++) {
    if (server.exitCode !== null) break
    try { if ((await request('/sign-in')).status === 200) return { server, request } } catch { /* Wait for the server. */ }
    await delay(250)
  }
  await stop(server)
  throw new Error('Built Next.js pilot did not start on loopback.')
}

const transaction = (description: string, amount: number, category: string) => ({ description, amount, category, type: 'expense' })

it('serves private user-specific pages and persistent transactions across a server restart', async () => {
  const userIds: string[] = []
  let running: Awaited<ReturnType<typeof start>> | undefined
  try {
    const { test } = await fixtureAuth.$context
    const a = await test.saveUser(test.createUser({ email: emailA, emailVerified: true }))
    userIds.push(a.id)
    const b = await test.saveUser(test.createUser({ email: emailB, emailVerified: true }))
    userIds.push(b.id)
    const loginA = await test.login({ userId: a.id })
    const cookieA = loginA.headers.get('cookie')!
    const cookieB = (await test.getAuthHeaders({ userId: b.id })).get('cookie')!
    expect(cookieA).toMatch(/^__Secure-pengepilot\.session_token=/)
    expect(loginA.cookies.some(cookie => cookie.secure && cookie.httpOnly)).toBe(true)

    running = await start()
    const signIn = await running.request('/sign-in')
    expect(signIn.status).toBe(200)
    expect(await signIn.text()).toContain('Fortsett med Google')
    expect((await running.request('/')).status).toBe(307)
    expect((await running.request('/api/transactions')).status).toBe(401)
    expect((await running.request('/design-preview')).status).toBe(404)
    expect((await running.request('/legacy/index.html')).status).toBe(404)
    const amountA = 12345, amountB = 98765, editedAmountA = 23456
    const createdA = await running.request('/api/transactions', 'POST', cookieA, transaction('HTTP A ' + suffix, amountA, 'Mat'))
    const createdB = await running.request('/api/transactions', 'POST', cookieB, transaction('HTTP B ' + suffix, amountB, 'Transport'))
    expect(createdA.status).toBe(201)
    expect(createdB.status).toBe(201)
    const { id: txA } = await createdA.json()
    const { id: txB } = await createdB.json()
    expect((await running.request(`/api/transactions/${txB}`, 'GET', cookieA)).status).toBe(404)
    expect((await running.request(`/api/transactions/${txA}`, 'PATCH', cookieB, { amount: 1 })).status).toBe(404)
    expect((await running.request(`/api/transactions/${txA}`, 'DELETE', cookieB)).status).toBe(404)
    expect((await running.request(`/api/transactions/${txA}`, 'PATCH', cookieA, { amount: 1 }, 'https://untrusted.invalid')).status).toBe(403)

    // Verify server-rendered data belongs to the session that requested it.
    for (const path of ['/', '/budget', '/analytics', '/coach']) {
      for (const [cookie, own, other] of [[cookieA, amountA, amountB], [cookieB, amountB, amountA]] as const) {
        const page = await running.request(path, 'GET', cookie)
        expect(page.status, path).toBe(200)
        expect(page.headers.get('cache-control'), path).toMatch(/no-store/)
        const html = await page.text()
        expect(html, path).toContain(formatNok(own))
        expect(html, path).not.toContain(formatNok(other))
      }
    }
    const edited = await running.request(`/api/transactions/${txA}`, 'PATCH', cookieA, { amount: editedAmountA })
    expect(edited.status).toBe(200)
    await stop(running.server)
    running = await start()
    const savedA = await running.request('/api/transactions', 'GET', cookieA)
    const savedB = await running.request('/api/transactions', 'GET', cookieB)
    expect(savedA.status).toBe(200)
    expect(savedB.status).toBe(200)
    expect(await savedA.json()).toEqual([expect.objectContaining({ id: txA, amount: editedAmountA })])
    expect(await savedB.json()).toEqual([expect.objectContaining({ id: txB, amount: amountB })])
    const deleted = await running.request(`/api/transactions/${txA}`, 'DELETE', cookieA)
    expect(deleted.status).toBe(200)
    expect(await (await running.request('/api/transactions', 'GET', cookieA)).json()).toEqual([])
    const signedOut = await running.request('/api/auth/sign-out', 'POST', cookieA, {})
    expect(signedOut.status).toBe(200)
    expect(signedOut.headers.getSetCookie().some(value => /session_token=.*max-age=0/i.test(value))).toBe(true)
    expect((await running.request('/api/transactions', 'GET', cookieA)).status).toBe(401)
    expect((await running.request('/', 'GET', cookieA)).status).toBe(307)
    expect((await running.request('/api/transactions', 'GET', cookieB)).status).toBe(200)
  } finally {
    if (running) await stop(running.server)
    try {
      if (userIds.length) {
        await prisma.mockTransaction.deleteMany({ where: { userId: { in: userIds } } })
        await prisma.user.deleteMany({ where: { id: { in: userIds } } })
      }
    } finally { await prisma.$disconnect() }
  }
}, 90_000)
