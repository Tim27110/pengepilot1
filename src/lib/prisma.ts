import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client'
import { readDatabaseConnection } from './database-config'

declare global {
  var prisma: PrismaClient | undefined
}

let client = global.prisma

// Only initialize the driver when an actual database operation is requested.
// Refuse to fall back to the driver's environment/default connection.
export function getPrisma(): PrismaClient {
  if (client) return client
  const { connectionString, managedPool } = readDatabaseConnection()
  const adapter = new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 5000,
    ...(managedPool ? { max: 3, ssl: { rejectUnauthorized: true } } : {}),
  })
  client = new PrismaClient({ adapter })
  if (process.env.NODE_ENV !== 'production') global.prisma = client
  return client
}
