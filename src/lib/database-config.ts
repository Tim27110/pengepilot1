// Explicit PostgreSQL configuration. Only the isolated Vercel Preview
// integration may supply the managed pool URL; other environments keep
// DATABASE_URL as their explicitly configured runtime connection.
type DatabaseEnv = Record<string, string | undefined>

function parsePostgres(value: string | undefined): URL | null {
  if (!value) return null
  try {
    const url = new URL(value)
    if (['postgres:', 'postgresql:'].includes(url.protocol) && url.hostname
      && url.username && url.pathname.length > 1 && !url.hash) return url
  } catch { /* Never include credentials in errors. */ }
  return null
}

function isManagedPostgres(url: URL, hostname: string): boolean {
  // Reject connection-string settings that permit insecure transport or
  // change certificate handling. The provider uses a trusted TLS endpoint.
  const modes = url.searchParams.getAll('sslmode')
  const allowedOptions = new Set(['sslmode', 'schema', 'pgbouncer', 'connection_limit', 'connect_timeout', 'application_name'])
  return url.hostname === hostname && Boolean(url.password)
    && modes.every(mode => ['require', 'verify-full'].includes(mode))
    && [...url.searchParams.keys()].every(key => allowedOptions.has(key))
    && url.searchParams.getAll('schema').every(schema => schema === 'public')
}

export function readDatabaseConnection(env: DatabaseEnv = process.env): {
  connectionString: string; managedPool: boolean
} {
  const directValue = env.DATABASE_URL
  const direct = parsePostgres(directValue)
  if (!directValue || !direct) throw new Error('A PostgreSQL DATABASE_URL is required.')

  if (env.VERCEL_ENV === 'preview' && env.DATABASE_URL_POOLED !== undefined) {
    const pooledValue = env.DATABASE_URL_POOLED
    const pooled = parsePostgres(pooledValue)
    if (!pooledValue || !pooled || !isManagedPostgres(direct, 'db.prisma.io')
      || !isManagedPostgres(pooled, 'pooled.db.prisma.io')
      || direct.username !== pooled.username || direct.pathname !== pooled.pathname) {
      throw new Error('Invalid managed Preview database configuration.')
    }
    return { connectionString: pooledValue, managedPool: true }
  }
  return { connectionString: directValue, managedPool: false }
}
