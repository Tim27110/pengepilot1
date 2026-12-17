// No fallback secret, host inference, wildcard origins or open registration.
// Environment values stay server-side; never return this object to a client.
export type AuthConfig = {
  baseURL: string
  secret: string
  googleClientId: string
  googleClientSecret: string
  allowedEmails: ReadonlySet<string>
}

export function readAuthConfig(env: Record<string, string | undefined> = process.env): AuthConfig | null {
  const { BETTER_AUTH_URL, BETTER_AUTH_SECRET, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, PENGEPILOT_ALLOWED_EMAILS } = env
  if (!BETTER_AUTH_URL || !BETTER_AUTH_SECRET || BETTER_AUTH_SECRET.length < 32 ||
      !GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET || !PENGEPILOT_ALLOWED_EMAILS) return null
  let url: URL
  try { url = new URL(BETTER_AUTH_URL) } catch { return null }
  const local = ['localhost', '127.0.0.1'].includes(url.hostname)
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:' && env.NODE_ENV !== 'production')) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null
  const emails = PENGEPILOT_ALLOWED_EMAILS.split(',').map(email => email.trim().toLowerCase()).filter(Boolean)
  if (!emails.length || emails.some(email => !/^[^\s@*,]+@[^\s@*,]+\.[^\s@*,]+$/.test(email))) return null
  return {
    baseURL: url.origin,
    secret: BETTER_AUTH_SECRET,
    googleClientId: GOOGLE_CLIENT_ID,
    googleClientSecret: GOOGLE_CLIENT_SECRET,
    allowedEmails: new Set(emails),
  }
}

export function canAccessPilot(config: AuthConfig, user: { email: string; emailVerified: boolean }): boolean {
  return user.emailVerified && config.allowedEmails.has(user.email.toLowerCase())
}

export function isTrustedMutationOrigin(headers: Headers, config: AuthConfig | null = readAuthConfig()): boolean {
  return config !== null && headers.get('origin') === config.baseURL
}
