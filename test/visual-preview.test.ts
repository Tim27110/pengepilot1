import { describe, expect, it } from 'vitest'
import { isVisualPreviewEnabled } from '../src/lib/visual-preview'

describe('isolated visual preview', () => {
  const preview = { VERCEL_ENV: 'preview', PENGEPILOT_VISUAL_PREVIEW: '1' }
  it('requires explicit opt-in in preview only', () => {
    expect(isVisualPreviewEnabled({})).toBe(false)
    expect(isVisualPreviewEnabled({ ...preview, VERCEL_ENV: 'production' })).toBe(false)
    expect(isVisualPreviewEnabled({ ...preview, VERCEL_ENV: 'development' })).toBe(false)
    expect(isVisualPreviewEnabled({ ...preview, PENGEPILOT_VISUAL_PREVIEW: '0' })).toBe(false)
    expect(isVisualPreviewEnabled(preview)).toBe(true)
  })
  it('refuses database and OAuth credentials even in preview', () => {
    for (const key of ['DATABASE_URL', 'DIRECT_URL', 'DATABASE_URL_POOLED', 'POSTGRES_URL', 'PRISMA_DATABASE_URL', 'BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'PENGEPILOT_ALLOWED_EMAILS']) {
      expect(isVisualPreviewEnabled({ ...preview, [key]: 'configured' })).toBe(false)
    }
  })
})
