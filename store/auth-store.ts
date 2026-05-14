import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { apiFetch } from '@/lib/api'
import type { User, UserRole } from '@/types'
import { clearAllGuestStorage } from '@/lib/guest-storage'
import { stringify } from 'node:querystring'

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
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isGuest: false,

      hasRole: (...roles) => {
        const state = get()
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
          const data = await apiFetch<{ user: User; accessToken: string }>('/api/auth/guest', {
            method: 'POST',
            body: JSON.stringify({}),
          })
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
          throw err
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
