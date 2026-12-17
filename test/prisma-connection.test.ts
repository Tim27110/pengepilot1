import { afterEach, describe, expect, it, vi } from 'vitest'
import { readDatabaseConnection } from '../src/lib/database-config'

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


describe('managed Preview database configuration', () => {
  const direct = 'postgresql://synthetic:fake@db.prisma.io/test?sslmode=require'
  const pool = 'postgresql://synthetic:fake@pooled.db.prisma.io/test?sslmode=require'
  const preview = { VERCEL_ENV: 'preview', DATABASE_URL: direct, DATABASE_URL_POOLED: pool }

  it('selects the managed pool only in Preview and leaves other environments unchanged', () => {
    expect(readDatabaseConnection(preview)).toEqual({ connectionString: pool, managedPool: true })
    for (const VERCEL_ENV of ['production', 'development', undefined]) {
      expect(readDatabaseConnection({ ...preview, VERCEL_ENV })).toEqual({ connectionString: direct, managedPool: false })
    }
    expect(readDatabaseConnection({ ...preview, DATABASE_URL_POOLED: undefined })).toEqual({ connectionString: direct, managedPool: false })
  })

  it.each([
    '',
    'file:./dev.db',
    'postgresql://synthetic:fake@unrelated.example/test',
    'postgresql://someone-else:fake@pooled.db.prisma.io/test',
    'postgresql://synthetic:fake@pooled.db.prisma.io/other',
    'postgresql://synthetic:fake@pooled.db.prisma.io/test?sslmode=disable',
    'postgresql://synthetic:fake@pooled.db.prisma.io/test?sslmode=no-verify',
    pool + '&sslmode=disable',
    'postgresql://synthetic:fake@pooled.db.prisma.io/test?sslmode=verify-ca',
    pool + '&sslrootcert=/tmp/cert',
    pool + '&host=unrelated.example',
    pool + '&user=other',
    pool + '&schema=other',
  ])('rejects an invalid/mismatched or insecure pool without falling back', (DATABASE_URL_POOLED) => {
    expect(() => readDatabaseConnection({ ...preview, DATABASE_URL_POOLED })).toThrow('Invalid managed Preview database configuration.')
  })

  it('does not use the pool when the direct URL is missing or the provider is different', () => {
    expect(() => readDatabaseConnection({ ...preview, DATABASE_URL: undefined })).toThrow('A PostgreSQL DATABASE_URL is required.')
    expect(() => readDatabaseConnection({ ...preview, DATABASE_URL: 'postgresql://synthetic:fake@localhost/test' })).toThrow('Invalid managed Preview database configuration.')
  })
})
