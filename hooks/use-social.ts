'use client'

import { useCallback, useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import { toast } from 'sonner'
import { apiFetch } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { useSocialStore } from '@/store/social-store'
import type { FriendshipStatus, SocialUser, Friend, FriendRequest, SocialUserDetail } from '@/types'

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  process.env.NEXT_PUBLIC_WS_URL ||
  'http://localhost:3001'

type UsersResponse = { users: SocialUser[]; nextCursor: string | null }
type SearchHistoryResponse = { history: string[] }
type UserProfileResponse = { user: SocialUserDetail }
type FriendsResponse = { friends: Friend[]; nextCursor: string | null }
type FriendRequestsResponse = { received: FriendRequest[]; sent: FriendRequest[] }
type SendFriendRequestResponse = {
  request?: { id: string }
  status: 'sent' | 'accepted'
  message?: string
}

export function useSocial() {
  const socketRef = useRef<Socket | null>(null)
  const { user, accessToken, isAuthenticated, isGuest } = useAuthStore()

  const {
    discoverUsers,
    discoverLoading,
    discoverError,
    discoverNextCursor,
    hasMoreDiscover,
    searchResults,
    searchLoading,
    searchQuery,
    searchNextCursor,
    hasMoreSearch,
    recentSearches,
    friends,
    friendsLoading,
    friendRequests,
    friendRequestsLoading,
    friendRequestCount,
    onlinePresence,
    setDiscoverUsers,
    appendDiscoverUsers,
    setDiscoverLoading,
    setDiscoverError,
    setSearchResults,
    appendSearchResults,
    setSearchLoading,
    setSearchQuery,
    setRecentSearches,
    setFriends,
    appendFriends,
    setFriendsLoading,
    setFriendRequests,
    setFriendRequestsLoading,
    updateUserFriendshipStatus,
    setUserOnline,
    removeFriend,
    removeFriendRequest,
  } = useSocialStore()

  // Connect social socket
  useEffect(() => {
    if (!isAuthenticated || isGuest || !user) return

    const socket = io(`${SOCKET_URL}/social`, {
      auth: { userId: user.id, token: accessToken },
      transports: ['websocket', 'polling'],
    })

    socketRef.current = socket

    socket.on('connect', () => {
      console.log('[Social] Connected')
    })

    socket.on('disconnect', () => {
      console.log('[Social] Disconnected')
    })

    // Presence updates
    socket.on('friend_presence', (data: { userId: string; isOnline: boolean; lastSeen: Date }) => {
      setUserOnline(data.userId, data.isOnline)
    })

    // Friend request notifications
    socket.on('friend_request_received', (data: { requestId: string; sender: any }) => {
      const { friendRequests } = useSocialStore.getState()
      const newRequest: FriendRequest = {
        id: data.requestId,
        user: {
          id: data.sender.id,
          username: data.sender.username,
          avatar: data.sender.avatar,
          lastSeen: data.sender.lastSeen,
          isOnline: true,
          profile: data.sender.profile,
          friendshipStatus: 'request_received' as FriendshipStatus,
        },
        createdAt: new Date(),
      }
      setFriendRequests({
        received: [newRequest, ...friendRequests.received],
        sent: friendRequests.sent,
      })
      updateUserFriendshipStatus(data.sender.id, 'request_received')
      toast.info(`${data.sender.username} sent you a friend request`)
    })

    socket.on('friend_request_accepted', (data: { requestId: string; accepter: any }) => {
      updateUserFriendshipStatus(data.accepter.id, 'friends')
      toast.success(`${data.accepter.username} accepted your friend request`)
    })

    socket.on('friend_request_rejected', (data: { requestId: string; rejectorId: string }) => {
      updateUserFriendshipStatus(data.rejectorId, 'none')
      removeFriendRequest(data.requestId, 'sent')
    })

    socket.on('friend_removed', (data: { byUserId: string }) => {
      removeFriend(data.byUserId)
      updateUserFriendshipStatus(data.byUserId, 'none')
    })

    return () => {
      socket.disconnect()
      socketRef.current = null
    }
  }, [isAuthenticated, isGuest, user, accessToken])

  // ==========================================
  // DISCOVER
  // ==========================================

  const fetchDiscover = useCallback(async (
    options?: {
      loadMore?: boolean
      gender?: string
      ageMin?: string
      ageMax?: string
      region?: string
      interest?: string
      language?: string
      onlineOnly?: boolean
      recentlyActive?: boolean
    }
  ) => {
    if (!accessToken) return

    setDiscoverLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('limit', '24')
      if (options?.loadMore && discoverNextCursor) params.set('cursor', discoverNextCursor)
      if (options?.gender) params.set('gender', options.gender)
      if (options?.ageMin) params.set('ageMin', options.ageMin)
      if (options?.ageMax) params.set('ageMax', options.ageMax)
      if (options?.region) params.set('region', options.region)
      if (options?.interest) params.set('interest', options.interest)
      if (options?.language) params.set('language', options.language)
      if (options?.onlineOnly) params.set('onlineOnly', 'true')
      if (options?.recentlyActive) params.set('recentlyActive', 'true')

      const data = await apiFetch<UsersResponse>(`/api/social/users/discover?${params}`, {
        token: accessToken,
      })

      if (options?.loadMore) {
        appendDiscoverUsers(data.users, data.nextCursor)
      } else {
        setDiscoverUsers(data.users, data.nextCursor)
      }
    } catch (error) {
      setDiscoverError(error instanceof Error ? error.message : 'Unknown error')
      toast.error(error instanceof Error ? error.message : 'Failed to fetch users')
    } finally {
      setDiscoverLoading(false)
    }
  }, [accessToken, discoverNextCursor])

  // ==========================================
  // SEARCH
  // ==========================================

  const searchUsers = useCallback(async (query: string, loadMore = false) => {
    if (!accessToken || !query.trim()) return

    setSearchLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('q', query)
      params.set('limit', '24')
      if (loadMore && searchNextCursor) params.set('cursor', searchNextCursor)

      const data = await apiFetch<UsersResponse>(`/api/social/users/search?${params}`, {
        token: accessToken,
      })

      if (loadMore) {
        appendSearchResults(data.users, data.nextCursor)
      } else {
        setSearchResults(data.users, data.nextCursor)
      }
    } catch (error) {
      console.error('[Social] Search error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to search users')
    } finally {
      setSearchLoading(false)
    }
  }, [accessToken, searchNextCursor])

  const fetchSearchHistory = useCallback(async () => {
    if (!accessToken) return
    try {
      const data = await apiFetch<SearchHistoryResponse>('/api/social/users/search/history', {
        token: accessToken,
      })
      setRecentSearches(data.history)
    } catch {}
  }, [accessToken])

  // ==========================================
  // USER PROFILE
  // ==========================================

  const fetchUserProfile = useCallback(async (userId: string) => {
    if (!accessToken) return null
    try {
      const data = await apiFetch<UserProfileResponse>(`/api/social/users/${userId}`, {
        token: accessToken,
      })
      return data.user
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to fetch profile')
      return null
    }
  }, [accessToken])

  // ==========================================
  // FRIEND SYSTEM
  // ==========================================

  const fetchFriends = useCallback(async (loadMore = false) => {
    if (!accessToken) return

    setFriendsLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('limit', '50')

      const data = await apiFetch<FriendsResponse>(`/api/social/friends?${params}`, {
        token: accessToken,
      })
      if (loadMore) {
        appendFriends(data.friends)
      } else {
        setFriends(data.friends)
      }
    } catch (error) {
      console.error('[Social] Fetch friends error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to fetch friends')
    } finally {
      setFriendsLoading(false)
    }
  }, [accessToken])

  const fetchFriendRequests = useCallback(async () => {
    if (!accessToken) return

    setFriendRequestsLoading(true)
    try {
      const data = await apiFetch<FriendRequestsResponse>('/api/social/friends/requests', {
        token: accessToken,
      })
      setFriendRequests(data)
    } catch (error) {
      console.error('[Social] Fetch friend requests error:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to fetch friend requests')
    } finally {
      setFriendRequestsLoading(false)
    }
  }, [accessToken])

  const sendFriendRequest = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      const data = await apiFetch<SendFriendRequestResponse>(`/api/social/friends/request/${targetUserId}`, {
        method: 'POST',
        body: JSON.stringify({}),
        token: accessToken,
      })
      const newStatus: FriendshipStatus = data.status === 'accepted' ? 'friends' : 'request_sent'
      updateUserFriendshipStatus(targetUserId, newStatus)
      toast.success(data.status === 'accepted' ? 'Friend request accepted' : 'Friend request sent')

      // Emit socket event
      if (socketRef.current && data.request) {
        socketRef.current.emit('send_friend_request', {
          targetId: targetUserId,
          requestId: data.request.id,
        })
      }

      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to send friend request')
      return false
    }
  }, [accessToken])

  const acceptFriendRequest = useCallback(async (requestId: string, senderId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      await apiFetch(`/api/social/friends/request/${requestId}/accept`, {
        method: 'POST',
        token: accessToken,
      })

      removeFriendRequest(requestId, 'received')
      updateUserFriendshipStatus(senderId, 'friends')
      toast.success('Friend request accepted')

      if (socketRef.current) {
        socketRef.current.emit('accept_friend_request', { senderId, requestId })
      }

      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to accept friend request')
      return false
    }
  }, [accessToken])

  const rejectFriendRequest = useCallback(async (requestId: string, senderId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      await apiFetch(`/api/social/friends/request/${requestId}/reject`, {
        method: 'POST',
        token: accessToken,
      })

      removeFriendRequest(requestId, 'received')
      updateUserFriendshipStatus(senderId, 'none')
      toast.success('Friend request rejected')

      if (socketRef.current) {
        socketRef.current.emit('reject_friend_request', { senderId, requestId })
      }

      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to reject friend request')
      return false
    }
  }, [accessToken])

  const removeFriendAction = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      await apiFetch(`/api/social/friends/${targetUserId}`, {
        method: 'DELETE',
        token: accessToken,
        body: JSON.stringify({}),
      })

      removeFriend(targetUserId)
      updateUserFriendshipStatus(targetUserId, 'none')
      toast.success('Friend removed')

      if (socketRef.current) {
        socketRef.current.emit('remove_friend', { targetId: targetUserId })
      }

      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to remove friend')
      return false
    }
  }, [accessToken])

  // ==========================================
  // BLOCK SYSTEM
  // ==========================================

  const blockUser = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      await apiFetch(`/api/social/users/${targetUserId}/block`, {
        method: 'POST',
        token: accessToken,
      })

      removeFriend(targetUserId)
      updateUserFriendshipStatus(targetUserId, 'none')
      toast.success('User blocked')

      if (socketRef.current) {
        socketRef.current.emit('block_user', { targetId: targetUserId })
      }

      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to block user')
      return false
    }
  }, [accessToken])

  const unblockUser = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      await apiFetch(`/api/social/users/${targetUserId}/block`, {
        method: 'DELETE',
        token: accessToken,
      })
      toast.success('User unblocked')

      if (socketRef.current) {
        socketRef.current.emit('unblock_user', { targetId: targetUserId })
      }

      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to unblock user')
      return false
    }
  }, [accessToken])

  // ==========================================
  // REPORT
  // ==========================================

  const reportUser = useCallback(async (
    targetUserId: string,
    reason: string,
    description?: string
  ): Promise<boolean> => {
    if (!accessToken) return false

    try {
      await apiFetch(`/api/social/users/${targetUserId}/report`, {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ reason, description }),
      })

      toast.success('Report submitted')
      return true
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to submit report')
      return false
    }
  }, [accessToken])

  return {
    // State
    discoverUsers,
    discoverLoading,
    discoverError,
    hasMoreDiscover,
    searchResults,
    searchLoading,
    searchQuery,
    hasMoreSearch,
    recentSearches,
    friends,
    friendsLoading,
    friendRequests,
    friendRequestsLoading,
    friendRequestCount,
    onlinePresence,

    // Actions
    fetchDiscover,
    searchUsers,
    fetchSearchHistory,
    fetchUserProfile,
    fetchFriends,
    fetchFriendRequests,
    sendFriendRequest,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriendAction,
    blockUser,
    unblockUser,
    reportUser,
    setSearchQuery,
  }
}
