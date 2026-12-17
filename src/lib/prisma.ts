import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'

declare global {
  var prisma: PrismaClient | undefined
}

let client = global.prisma

// Only initialize the driver when an actual database operation is requested.
// Refuse to fall back to the driver's environment/default connection.
export function getPrisma(): PrismaClient {
  if (client) return client
  const connectionString = process.env.DATABASE_URL
  let url: URL | undefined
  try {
    if (connectionString) url = new URL(connectionString)
  } catch {
    // Never expose the connection string in an error.
  }
  if (!connectionString || !url || !['postgres:', 'postgresql:'].includes(url.protocol)
    || !url.hostname || !url.username || url.pathname.length <= 1) {
    throw new Error('A PostgreSQL DATABASE_URL is required.')
  }
  const adapter = new PrismaPg({ connectionString, connectionTimeoutMillis: 5000 })
  client = new PrismaClient({ adapter })
  if (process.env.NODE_ENV !== 'production') global.prisma = client
  return client
}
