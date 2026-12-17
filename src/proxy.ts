import { NextResponse } from 'next/server'

// Preserve the legacy file in Git, but don't serve the old unscoped localStorage
// app from the new authenticated application's origin.
export function proxy() {
  return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
}

export const config = { matcher: ['/legacy/:path*'] }
