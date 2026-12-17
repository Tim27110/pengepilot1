import { NextResponse } from 'next/server'
import { getAuthenticatedUser } from './auth'
import { isTrustedMutationOrigin } from './auth-config'

export function privateJson(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } })
}

export async function authorizeApi(request: Request): Promise<{ userId: string } | { response: NextResponse }> {
  try {
    const user = await getAuthenticatedUser(request.headers)
    if (!user) return { response: privateJson({ error: 'Du må logge inn.' }, 401) }
    if (request.method !== 'GET' && !isTrustedMutationOrigin(request.headers)) {
      return { response: privateJson({ error: 'Ugyldig forespørsel.' }, 403) }
    }
    return { userId: user.id }
  } catch {
    return { response: privateJson({ error: 'Innlogging er midlertidig utilgjengelig.' }, 503) }
  }
}
