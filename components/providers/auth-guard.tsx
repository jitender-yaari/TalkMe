'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuthStore } from '@/store/auth-store'
import type { UserRole } from '@/types'

interface AuthGuardProps {
  children: React.ReactNode
  /** Redirect authenticated users away (for login/signup pages) */
  redirectIfAuthenticated?: boolean
  /** Require authentication — redirects guests/unauthenticated users */
  requireAuth?: boolean
  /** Restrict access to specific roles — shows 403 for everyone else */
  allowedRoles?: UserRole[]
  redirectTo?: string
}

export function AuthGuard({
  children,
  redirectIfAuthenticated = false,
  requireAuth = false,
  allowedRoles,
  redirectTo,
}: AuthGuardProps) {
  const router = useRouter()
  const { isAuthenticated, isGuest, user } = useAuthStore()

  const isAuthorized =
    !allowedRoles ||
    (!isGuest && !!user && allowedRoles.includes(user.role))

  useEffect(() => {
    if (redirectIfAuthenticated && isAuthenticated) {
      router.replace(redirectTo ?? '/')
      return
    }
    if (requireAuth && !isAuthenticated) {
      router.replace(redirectTo ?? '/login')
      return
    }
    if (requireAuth && isAuthenticated && allowedRoles && !isAuthorized) {
      router.replace('/403')
    }
  }, [isAuthenticated, isGuest, user, redirectIfAuthenticated, requireAuth, allowedRoles, isAuthorized, redirectTo, router])

  // Prevent content flash
  if (redirectIfAuthenticated && isAuthenticated) return null
  if (requireAuth && !isAuthenticated) return null
  if (requireAuth && isAuthenticated && allowedRoles && !isAuthorized) return null

  return <>{children}</>
}
