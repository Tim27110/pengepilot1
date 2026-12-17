import { betterAuth } from 'better-auth'
import { prismaAdapter } from '@better-auth/prisma-adapter'
import { getPrisma } from './prisma'
import { canAccessPilot, readAuthConfig, type AuthConfig } from './auth-config'

// Shared options for the production auth instance and isolated integration tests.
// The test-only plugin is never imported or enabled here.
export function buildAuthOptions(config: AuthConfig) {
  return {
    appName: 'PengePilot',
    baseURL: config.baseURL,
    secret: config.secret,
    trustedOrigins: [config.baseURL],
    database: prismaAdapter(getPrisma(), { provider: 'postgresql' }),
    emailAndPassword: { enabled: false },
    socialProviders: {
      google: {
        clientId: config.googleClientId,
        clientSecret: config.googleClientSecret,
        prompt: 'select_account' as const,
        accessType: 'online' as const,
        includeGrantedScopes: false,
      },
    },
    // Read the session from the DB every time; a revoked session cannot use a cookie cache.
    session: { expiresIn: 8 * 60 * 60, disableSessionRefresh: true, cookieCache: { enabled: false } },
    account: { accountLinking: { enabled: false }, encryptOAuthTokens: true },
    rateLimit: { enabled: true, storage: 'database' as const, window: 60, max: 30 },
    advanced: { useSecureCookies: config.baseURL.startsWith('https:'), cookiePrefix: 'pengepilot' },
    databaseHooks: {
      user: {
        create: {
          before: async (user: { email: string; emailVerified: boolean }) => canAccessPilot(config, user),
        },
      },
    },
  }
}

function createAuth(config: AuthConfig) {
  return betterAuth(buildAuthOptions(config))
}

let auth: ReturnType<typeof createAuth> | undefined
export function getAuth() {
  const config = readAuthConfig()
  if (!config) return null
  return auth ??= createAuth(config)
}

export async function getAuthenticatedUser(headers: Headers): Promise<{ id: string } | null> {
  const config = readAuthConfig()
  const instance = getAuth()
  if (!config || !instance) return null
  const session = await instance.api.getSession({ headers })
  if (!session?.user?.id || !canAccessPilot(config, session.user)) return null
  return { id: session.user.id }
}
