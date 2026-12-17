import { z } from 'zod'
import { getAuth } from '../../../../lib/auth'
import { privateJson } from '../../../../lib/api-auth'
import { isTrustedMutationOrigin, readAuthConfig } from '../../../../lib/auth-config'

export const dynamic = 'force-dynamic'

// Expose only the endpoints required by the closed Google pilot. No password,
// account linking, user update, account deletion or token retrieval endpoints.
const allowedGet = new Set(['/api/auth/callback/google'])
const allowedPost = new Set(['/api/auth/sign-in/social', '/api/auth/sign-out'])
const signInBody = z.object({
  provider: z.literal('google'),
  callbackURL: z.literal('/').optional(),
  errorCallbackURL: z.literal('/sign-in?error=1').optional(),
}).strict()

async function handle(request: Request) {
  const path = new URL(request.url).pathname
  if (!(request.method === 'GET' ? allowedGet : allowedPost).has(path)) {
    return privateJson({ error: 'Ikke tilgjengelig.' }, 404)
  }
  try {
    const config = readAuthConfig()
    if (!config) return privateJson({ error: 'Innlogging er ikke konfigurert.' }, 503)
    if (request.method === 'POST' && !isTrustedMutationOrigin(request.headers, config)) {
      return privateJson({ error: 'Ugyldig forespørsel.' }, 403)
    }
    if (path === '/api/auth/sign-in/social') {
      // No user-supplied extra scopes, tokens, provider or redirect destination.
      try {
        signInBody.parse(await request.clone().json())
      } catch {
        return privateJson({ error: 'Ugyldig innloggingsforespørsel.' }, 400)
      }
    }
    const auth = getAuth()
    if (!auth) return privateJson({ error: 'Innlogging er ikke konfigurert.' }, 503)
    const response = await auth.handler(request)
    // Auth responses, including redirects, must not enter shared caches.
    const headers = new Headers(response.headers)
    headers.set('Cache-Control', 'private, no-store')
    return new Response(response.body, { status: response.status, headers })
  } catch {
    return privateJson({ error: 'Innlogging er midlertidig utilgjengelig.' }, 503)
  }
}

export const GET = handle
export const POST = handle
