'use client'

import { useState } from 'react'
import { authClient } from '../lib/auth-client'

export function SignInButton() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function signIn() {
    setPending(true)
    setError('')
    try {
      const result = await authClient.signIn.social({ provider: 'google', callbackURL: '/', errorCallbackURL: '/sign-in?error=1' })
      if (result.error) throw new Error('sign-in')
    } catch {
      setError('Innloggingen kunne ikke startes. Prøv igjen.')
      setPending(false)
    }
  }
  return <div className="auth-actions">
    <button type="button" className="button" onClick={() => void signIn()} disabled={pending}>{pending ? 'Åpner innlogging …' : 'Fortsett med Google'}</button>
    {error && <p role="alert" className="form-error">{error}</p>}
  </div>
}

export function SignOutButton() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function signOut() {
    setPending(true)
    setError('')
    try {
      const result = await authClient.signOut()
      if (result.error) throw new Error('sign-out')
      // Full navigation discards in-memory financial page data.
      window.location.replace('/sign-in')
    } catch {
      setError('Utloggingen mislyktes. Prøv igjen.')
      setPending(false)
    }
  }
  return <div className="auth-actions">
    <button className="secondary-button sign-out" type="button" onClick={() => void signOut()} disabled={pending}>{pending ? 'Logger ut …' : 'Logg ut'}</button>
    {error && <p role="alert" className="form-error">{error}</p>}
  </div>
}
