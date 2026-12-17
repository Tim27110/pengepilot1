import { cache } from 'react'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getAuthenticatedUser } from './auth'

export const currentPageUser = cache(async () => getAuthenticatedUser(await headers()))

export async function requirePageUser() {
  const user = await currentPageUser()
  if (!user) redirect('/sign-in')
  return user
}
