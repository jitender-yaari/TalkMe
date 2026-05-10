import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { User, UserRole } from '@/types'
import { clearAllGuestStorage } from '@/lib/guest-storage'

interface AuthStore {
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  isGuest: boolean

  /** Returns true if the current user has one of the given roles */
  hasRole: (...roles: UserRole[]) => boolean

  setUser: (user: User | null) => void
  setAccessToken: (token: string | null) => void
  updatePhotos: (photos: string[]) => void

  login: (user: User, token: string) => void
  loginAsGuest: () => Promise<void>
  logout: () => void
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isGuest: false,

      hasRole: (...roles) => {
        const state = useAuthStore.getState()
        if (!state.user || state.isGuest) return false
        return roles.includes(state.user.role)
      },

      setUser: (user) => set({ user }),
      setAccessToken: (token) => set({ accessToken: token }),
      updatePhotos: (photos) =>
        set((state) => ({
          user: state.user ? { ...state.user, photos } : null,
        })),

      login: (user, token) => set({
        user,
        accessToken: token,
        isAuthenticated: true,
        isGuest: false,
      }),

      loginAsGuest: async () => {
        try {
          const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
          const res = await fetch(`${API_BASE}/api/auth/guest`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
          })
          if (!res.ok) throw new Error('Guest login failed')
          const data = await res.json()
          set({
            user: {
              ...data.user,
              role: data.user.role || 'ROLE_GUEST',
              createdAt: new Date(data.user.createdAt),
            },
            accessToken: data.accessToken,
            isAuthenticated: true,
            isGuest: true,
          })
        } catch (err) {
          console.error('[AuthStore] Guest login error:', err)
        }
      },
      
      logout: () => {
        const state = useAuthStore.getState()
        // Clear IndexedDB guest data when a guest session ends
        if (state.isGuest) {
          clearAllGuestStorage().catch(() => {})
        }
        set({
          user: null,
          accessToken: null,
          isAuthenticated: false,
          isGuest: false,
        })
      },
    }),
    {
      name: 'talkme-auth-store',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
        isGuest: state.isGuest,
      }),
    }
  )
)
