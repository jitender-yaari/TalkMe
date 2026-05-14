/**
 * Typed API client — wraps fetch with auth token injection and error handling.
 * All data comes from the real backend. No hardcoded values.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

// Cache for CSRF token to avoid redundant fetches
let cachedCsrfToken: string | null = null

async function getCsrfToken(): Promise<string> {
  if (cachedCsrfToken) {
    return cachedCsrfToken
  }

  try {
    const response = await fetch(`${API_BASE}/api/csrf-token`, {
      method: 'GET',
      credentials: 'include',
    })

    if (!response.ok) {
      throw new Error('Failed to fetch CSRF token')
    }

    const data = await response.json()
    cachedCsrfToken = String(data.csrfToken)
    return cachedCsrfToken
  } catch (error) {
    console.error('[API] CSRF token fetch failed:', error)
    throw error
  }
}

interface ApiOptions extends RequestInit {
  token?: string | null
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const { token, ...init } = options

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string>),
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  // For state-mutating requests, fetch and attach CSRF token
  const method = (init.method || 'GET').toUpperCase()
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    // Skip CSRF for auth signup/guest endpoints
    if (!path.startsWith('/api/auth/signup') && !path.startsWith('/api/auth/guest')) {
      try {
        const csrfToken = await getCsrfToken()
        headers['X-CSRF-Token'] = csrfToken
      } catch (error) {
        console.warn('[API] Could not attach CSRF token:', error)
      }
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    credentials: 'include', // send HttpOnly refresh-token cookie
  })

  if (!res.ok) {
    let message = res.statusText
    try {
      const body = await res.json()
      if (Array.isArray(body.error)) {
        message = body.error
          .map((item: { message?: string }) => item.message)
          .filter(Boolean)
          .join(', ') || message
      } else {
        message = body.error || body.message || message
      }
    } catch {
      // ignore parse error
    }
    throw new ApiError(res.status, message)
  }

  return res.json() as Promise<T>
}

// ─── SWR fetcher factory ──────────────────────────────────────────────────

export function makeAuthFetcher(token: string | null) {
  return (url: string) =>
    apiFetch<any>(url, { token })
}

// ─── Admin API helpers ────────────────────────────────────────────────────

export interface AdminStats {
  totalUsers: number
  bannedUsers: number
  totalGuests: number
  pendingReports: number
  totalReports: number
  totalConversations: number
  totalMessages: number
  onlineNow: number
  newUsersLast24h: number
}

export interface AdminUser {
  id: string
  username: string
  email: string | null
  role: string
  isBanned: boolean
  banReason: string | null
  isGuest: boolean
  createdAt: string
  lastSeen: string
  isOnline: boolean
  _count: {
    reportedBy: number
    reports: number
  }
}

export interface AdminReport {
  id: string
  reason: string
  description: string | null
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed'
  createdAt: string
  reviewedAt: string | null
  reviewedBy: string | null
  reporter: { id: string; username: string; avatar: string | null }
  reportedUser: { id: string; username: string; avatar: string | null; isBanned: boolean }
}

export interface AuditLogEntry {
  id: string
  action: string
  entityType: string | null
  entityId: string | null
  metadata: unknown
  createdAt: string
  actor: { id: string; username: string; role: string }
  target: { id: string; username: string } | null
}

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  pages: number
}
