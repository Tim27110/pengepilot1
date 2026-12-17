// A separate visual review route, never an alternative to authentication.
// Explicitly reject production and any environment carrying database/auth credentials.
const forbiddenKeys = [
  'DATABASE_URL', 'DIRECT_URL', 'DATABASE_URL_POOLED', 'POSTGRES_URL', 'PRISMA_DATABASE_URL',
  'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET',
  'PENGEPILOT_ALLOWED_EMAILS',
]

export function isVisualPreviewEnabled(env: Record<string, string | undefined> = process.env): boolean {
  return env.VERCEL_ENV === 'preview' && env.PENGEPILOT_VISUAL_PREVIEW === '1' &&
    forbiddenKeys.every(key => !env[key])
}
