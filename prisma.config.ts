import 'dotenv/config'
import { defineConfig } from 'prisma/config'

// Generate/build does not require live database credentials.
// Migration commands must receive an explicit direct connection URL.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DIRECT_URL,
  },
})
