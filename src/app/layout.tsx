import './globals.css'
import React from 'react'

export const metadata = {
  title: 'PengePilot',
  description: 'En personlig økonomiplattform for oversikt, transaksjoner, budsjett og analyse.',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="no"><body>{children}</body></html>
}
