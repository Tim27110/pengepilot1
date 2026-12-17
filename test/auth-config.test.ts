import { describe, expect, it } from 'vitest'
import { readAuthConfig, canAccessPilot, isTrustedMutationOrigin } from '../src/lib/auth-config'

const env = {
  // Synthetic config only; no real credentials.
  BETTER_AUTH_URL: 'https://pilot.example.invalid',
  BETTER_AUTH_SECRET: 'x'.repeat(48),
  GOOGLE_CLIENT_ID: 'test',
  GOOGLE_CLIENT_SECRET: 'test',
  PENGEPILOT_ALLOWED_EMAILS: 'a@example.invalid, B@example.invalid',
}
describe('closed pilot configuration', () => {
  it('does not enable login with missing values or a short secret', () => {
    expect(readAuthConfig({})).toBeNull()
    expect(readAuthConfig({ ...env, BETTER_AUTH_SECRET: 'short' })).toBeNull()
    expect(readAuthConfig({ ...env, PENGEPILOT_ALLOWED_EMAILS: '' })).toBeNull()
  })
  it('refuses wildcards, non-HTTPS remote hosts, and URLs with paths or credentials', () => {
    for (const BETTER_AUTH_URL of ['http://pilot.example.invalid','https://pilot.example.invalid/path','https://x:y@pilot.example.invalid']) {
      expect(readAuthConfig({ ...env, BETTER_AUTH_URL })).toBeNull()
    }
    expect(readAuthConfig({ ...env, PENGEPILOT_ALLOWED_EMAILS: '*@example.invalid' })).toBeNull()
    expect(readAuthConfig({ ...env, NODE_ENV: 'production', BETTER_AUTH_URL: 'http://localhost:3000' })).toBeNull()
  })
  it('permits only verified, allowlisted accounts', () => {
    const config = readAuthConfig(env)!
    expect(canAccessPilot(config, { email: 'b@example.invalid', emailVerified: true })).toBe(true)
    expect(canAccessPilot(config, { email: 'b@example.invalid', emailVerified: false })).toBe(false)
    expect(canAccessPilot(config, { email: 'c@example.invalid', emailVerified: true })).toBe(false)
  })
  it('rejects missing or different origins', () => {
    const config = readAuthConfig(env)!
    expect(isTrustedMutationOrigin(new Headers(), config)).toBe(false)
    expect(isTrustedMutationOrigin(new Headers({ Origin: config.baseURL + '.evil.invalid' }), config)).toBe(false)
    expect(isTrustedMutationOrigin(new Headers({ Origin: config.baseURL }), config)).toBe(true)
  })
})
