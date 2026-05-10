import { create } from 'zustand'
import type { SocialUser, Friend, FriendRequest } from '@/types'

interface SocialState {
  // Discover
  discoverUsers: SocialUser[]
  discoverLoading: boolean
  discoverError: string | null
  discoverNextCursor: string | null
  hasMoreDiscover: boolean

  // Search
  searchResults: SocialUser[]
  searchLoading: boolean
  searchQuery: string
  searchNextCursor: string | null
  hasMoreSearch: boolean
  recentSearches: string[]

  // Friends
  friends: Friend[]
  friendsLoading: boolean
  friendRequests: { received: FriendRequest[]; sent: FriendRequest[] }
  friendRequestsLoading: boolean
  friendRequestCount: number

  // Online presence (userId -> isOnline)
  onlinePresence: Record<string, boolean>

  // Actions
  setDiscoverUsers: (users: SocialUser[], cursor: string | null) => void
  appendDiscoverUsers: (users: SocialUser[], cursor: string | null) => void
  setDiscoverLoading: (loading: boolean) => void
  setDiscoverError: (error: string | null) => void

  setSearchResults: (results: SocialUser[], cursor: string | null) => void
  appendSearchResults: (results: SocialUser[], cursor: string | null) => void
  setSearchLoading: (loading: boolean) => void
  setSearchQuery: (query: string) => void
  setRecentSearches: (searches: string[]) => void

  setFriends: (friends: Friend[]) => void
  appendFriends: (friends: Friend[]) => void
  setFriendsLoading: (loading: boolean) => void
  setFriendRequests: (requests: { received: FriendRequest[]; sent: FriendRequest[] }) => void
  setFriendRequestsLoading: (loading: boolean) => void

  // Update a user's friendship status across all lists
  updateUserFriendshipStatus: (userId: string, status: import('@/types').FriendshipStatus) => void

  // Online presence
  setUserOnline: (userId: string, isOnline: boolean) => void
  setOnlinePresence: (presence: Record<string, boolean>) => void

  // Remove from lists
  removeFriend: (userId: string) => void
  removeFriendRequest: (requestId: string, type: 'sent' | 'received') => void
}

export const useSocialStore = create<SocialState>((set) => ({
  discoverUsers: [],
  discoverLoading: false,
  discoverError: null,
  discoverNextCursor: null,
  hasMoreDiscover: false,

  searchResults: [],
  searchLoading: false,
  searchQuery: '',
  searchNextCursor: null,
  hasMoreSearch: false,
  recentSearches: [],

  friends: [],
  friendsLoading: false,
  friendRequests: { received: [], sent: [] },
  friendRequestsLoading: false,
  friendRequestCount: 0,

  onlinePresence: {},

  setDiscoverUsers: (users, cursor) =>
    set({ discoverUsers: users, discoverNextCursor: cursor, hasMoreDiscover: cursor !== null, discoverError: null }),

  appendDiscoverUsers: (users, cursor) =>
    set((state) => ({
      discoverUsers: [...state.discoverUsers, ...users],
      discoverNextCursor: cursor,
      hasMoreDiscover: cursor !== null,
    })),

  setDiscoverLoading: (loading) => set({ discoverLoading: loading }),
  setDiscoverError: (error) => set({ discoverError: error, discoverLoading: false }),

  setSearchResults: (results, cursor) =>
    set({ searchResults: results, searchNextCursor: cursor, hasMoreSearch: cursor !== null }),

  appendSearchResults: (results, cursor) =>
    set((state) => ({
      searchResults: [...state.searchResults, ...results],
      searchNextCursor: cursor,
      hasMoreSearch: cursor !== null,
    })),

  setSearchLoading: (loading) => set({ searchLoading: loading }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setRecentSearches: (searches) => set({ recentSearches: searches }),

  setFriends: (friends) => set({ friends }),
  appendFriends: (friends) => set((state) => ({ friends: [...state.friends, ...friends] })),
  setFriendsLoading: (loading) => set({ friendsLoading: loading }),

  setFriendRequests: (requests) =>
    set({ friendRequests: requests, friendRequestCount: requests.received.length }),

  setFriendRequestsLoading: (loading) => set({ friendRequestsLoading: loading }),

  updateUserFriendshipStatus: (userId, status) =>
    set((state) => ({
      discoverUsers: state.discoverUsers.map((u) =>
        u.id === userId ? { ...u, friendshipStatus: status } : u
      ),
      searchResults: state.searchResults.map((u) =>
        u.id === userId ? { ...u, friendshipStatus: status } : u
      ),
    })),

  setUserOnline: (userId, isOnline) =>
    set((state) => ({
      onlinePresence: { ...state.onlinePresence, [userId]: isOnline },
      discoverUsers: state.discoverUsers.map((u) =>
        u.id === userId ? { ...u, isOnline } : u
      ),
      searchResults: state.searchResults.map((u) =>
        u.id === userId ? { ...u, isOnline } : u
      ),
      friends: state.friends.map((f) =>
        f.id === userId ? { ...f, isOnline } : f
      ),
    })),

  setOnlinePresence: (presence) => set({ onlinePresence: presence }),

  removeFriend: (userId) =>
    set((state) => ({
      friends: state.friends.filter((f) => f.id !== userId),
    })),

  removeFriendRequest: (requestId, type) =>
    set((state) => ({
      friendRequests: {
        ...state.friendRequests,
        [type]: state.friendRequests[type].filter((r) => r.id !== requestId),
      },
      friendRequestCount: type === 'received'
        ? Math.max(0, state.friendRequestCount - 1)
        : state.friendRequestCount,
    })),
}))
