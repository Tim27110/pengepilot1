import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('database connection configuration', () => {
  it('can import the module without credentials during build, but refuses to connect', async () => {
    vi.stubEnv('DATABASE_URL', '')
    const { getPrisma } = await import('../src/lib/prisma')
    expect(() => getPrisma()).toThrow('A PostgreSQL DATABASE_URL is required.')
  })

  it.each(['file:./dev.db', 'postgresql://', 'not-a-url'])('rejects invalid connection strings (%s) without exposing them', async (value) => {
    vi.stubEnv('DATABASE_URL', value)
    const { getPrisma } = await import('../src/lib/prisma')
    expect(() => getPrisma()).toThrow('A PostgreSQL DATABASE_URL is required.')
  })
})
