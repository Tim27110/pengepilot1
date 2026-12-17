// Exercise the built Next.js server without any database or OAuth credentials.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { setTimeout as delay } from 'node:timers/promises'

const visual = process.argv.includes('--visual-preview')
const socket = createServer()
await new Promise((resolve, reject) => {
  socket.once('error', reject)
  socket.listen(0, '127.0.0.1', resolve)
})
const port = socket.address().port
await new Promise(resolve => socket.close(resolve))
const origin = `http://127.0.0.1:${port}`

const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '--hostname', '127.0.0.1', '--port', String(port)], {
  env: {
    ...process.env, NODE_ENV: 'production', NEXT_TELEMETRY_DISABLED: '1',
    DATABASE_URL: '', DIRECT_URL: '', BETTER_AUTH_SECRET: '', BETTER_AUTH_URL: '',
    GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: '', PENGEPILOT_ALLOWED_EMAILS: '',
    DATABASE_URL_POOLED: '', POSTGRES_URL: '', PRISMA_DATABASE_URL: '',
    VERCEL_ENV: visual ? 'preview' : 'production', PENGEPILOT_VISUAL_PREVIEW: visual ? '1' : '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})
let output = ''
server.stdout.on('data', chunk => { output = (output + chunk).slice(-3000) })
server.stderr.on('data', chunk => { output = (output + chunk).slice(-3000) })
const stopped = new Promise(resolve => server.once('close', resolve))
const get = (path, options = {}) => fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(5000), ...options })

try {
  let ready = false
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) break
    try {
      if ((await get('/sign-in')).status === 200) { ready = true; break }
    } catch { /* Server starting. */ }
    await delay(500)
  }
  assert(ready, 'Next.js server must start with no credentials.')
  const signIn = await get('/sign-in')
  assert.equal(signIn.status, 200)
  assert.match(await signIn.text(), /Innlogging er ikke konfigurert/)
  for (const path of ['/', '/transactions', '/budget', '/goals', '/analytics', '/coach', '/bank', '/settings', '/settings/privacy']) {
    const response = await get(path)
    assert.equal(response.status, 307, path)
    assert.equal(response.headers.get('location'), '/sign-in', path)
    assert.match(response.headers.get('cache-control') ?? '', /no-store/, path)
  }
  for (const [path, method] of [
    ['/api/transactions', 'GET'], ['/api/transactions', 'POST'],
    ['/api/transactions/forged-id', 'GET'], ['/api/transactions/forged-id', 'PATCH'],
    ['/api/transactions/forged-id', 'DELETE'],
  ]) {
    const response = await get(path, { method, headers: { cookie: 'pengepilot.session_token=forged' } })
    assert.equal(response.status, 401, method + ' ' + path)
    assert.match(response.headers.get('cache-control') ?? '', /no-store/)
  }
  assert.equal((await get('/api/auth/sign-in/social', { method: 'POST' })).status, 503)
  assert.equal((await get('/legacy/index.html')).status, 404)
  const design = await get('/design-preview')
  assert.equal(design.status, visual ? 200 : 404)
  if (visual) {
    const html = await design.text()
    assert.match(html, /Alle beløp nedenfor er oppdiktede/)
    assert.match(html, /Eksempelinntekt/)
    assert.match(html, /Månedlig oversikt/)
    assert.match(html, /Din økonomiske oversikt/)
    for (const [path, label] of [['/design-preview?section=%2Ftransactions&type=expense','Eksempelhusleie'], ['/design-preview?section=%2Fbudget','Budsjett ikke satt'], ['/design-preview?section=%2Fcoach','Regelbasert']]) {
      const page = await get(path)
      assert.equal(page.status, 200, path)
      assert.match(await page.text(), new RegExp(label, 'i'))
    }
    assert.doesNotMatch(html, /Legg til transaksjon/)
  }
  console.log('HTTP smoke test: all pages and transaction APIs reject unauthorized access; legacy is not served; missing auth config fails closed.')
} catch (error) {
  console.error(output)
  throw error
} finally {
  server.kill('SIGTERM')
  await Promise.race([stopped, delay(5000)])
  if (server.exitCode === null && server.signalCode === null) server.kill('SIGKILL')
}
