'use client'

import { useCallback, useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuthStore } from '@/store/auth-store'
import { useSocialStore } from '@/store/social-store'
import type { FriendshipStatus, SocialUser, Friend, FriendRequest } from '@/types'

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:3001'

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
    })

    socket.on('friend_request_accepted', (data: { requestId: string; accepter: any }) => {
      updateUserFriendshipStatus(data.accepter.id, 'friends')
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
    options?: { loadMore?: boolean; gender?: string; region?: string; onlineOnly?: boolean }
  ) => {
    if (!accessToken) return

    setDiscoverLoading(true)
    try {
      const params = new URLSearchParams()
      params.set('limit', '24')
      if (options?.loadMore && discoverNextCursor) params.set('cursor', discoverNextCursor)
      if (options?.gender) params.set('gender', options.gender)
      if (options?.region) params.set('region', options.region)
      if (options?.onlineOnly) params.set('onlineOnly', 'true')

      const res = await fetch(`${API_URL}/api/social/users/discover?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) throw new Error('Failed to fetch users')

      const data = await res.json()

      if (options?.loadMore) {
        appendDiscoverUsers(data.users, data.nextCursor)
      } else {
        setDiscoverUsers(data.users, data.nextCursor)
      }
    } catch (error) {
      setDiscoverError(error instanceof Error ? error.message : 'Unknown error')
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

      const res = await fetch(`${API_URL}/api/social/users/search?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) throw new Error('Failed to search users')

      const data = await res.json()

      if (loadMore) {
        appendSearchResults(data.users, data.nextCursor)
      } else {
        setSearchResults(data.users, data.nextCursor)
      }
    } catch (error) {
      console.error('[Social] Search error:', error)
    } finally {
      setSearchLoading(false)
    }
  }, [accessToken, searchNextCursor])

  const fetchSearchHistory = useCallback(async () => {
    if (!accessToken) return
    try {
      const res = await fetch(`${API_URL}/api/social/users/search/history`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      if (!res.ok) return
      const data = await res.json()
      setRecentSearches(data.history)
    } catch {}
  }, [accessToken])

  // ==========================================
  // USER PROFILE
  // ==========================================

  const fetchUserProfile = useCallback(async (userId: string) => {
    if (!accessToken) return null
    try {
      const res = await fetch(`${API_URL}/api/social/users/${userId}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
      if (!res.ok) return null
      const data = await res.json()
      return data.user
    } catch {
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

      const res = await fetch(`${API_URL}/api/social/friends?${params}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) throw new Error('Failed to fetch friends')

      const data = await res.json()
      if (loadMore) {
        appendFriends(data.friends)
      } else {
        setFriends(data.friends)
      }
    } catch (error) {
      console.error('[Social] Fetch friends error:', error)
    } finally {
      setFriendsLoading(false)
    }
  }, [accessToken])

  const fetchFriendRequests = useCallback(async () => {
    if (!accessToken) return

    setFriendRequestsLoading(true)
    try {
      const res = await fetch(`${API_URL}/api/social/friends/requests`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) throw new Error('Failed to fetch friend requests')

      const data = await res.json()
      setFriendRequests(data)
    } catch (error) {
      console.error('[Social] Fetch friend requests error:', error)
    } finally {
      setFriendRequestsLoading(false)
    }
  }, [accessToken])

  const sendFriendRequest = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      const res = await fetch(`${API_URL}/api/social/friends/request/${targetUserId}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) return false

      const data = await res.json()
      const newStatus: FriendshipStatus = data.status === 'accepted' ? 'friends' : 'request_sent'
      updateUserFriendshipStatus(targetUserId, newStatus)

      // Emit socket event
      if (socketRef.current && data.request) {
        socketRef.current.emit('send_friend_request', {
          targetId: targetUserId,
          requestId: data.request.id,
        })
      }

      return true
    } catch {
      return false
    }
  }, [accessToken])

  const acceptFriendRequest = useCallback(async (requestId: string, senderId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      const res = await fetch(`${API_URL}/api/social/friends/request/${requestId}/accept`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) return false

      removeFriendRequest(requestId, 'received')
      updateUserFriendshipStatus(senderId, 'friends')

      if (socketRef.current) {
        socketRef.current.emit('accept_friend_request', { senderId, requestId })
      }

      return true
    } catch {
      return false
    }
  }, [accessToken])

  const rejectFriendRequest = useCallback(async (requestId: string, senderId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      const res = await fetch(`${API_URL}/api/social/friends/request/${requestId}/reject`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) return false

      removeFriendRequest(requestId, 'received')
      updateUserFriendshipStatus(senderId, 'none')

      if (socketRef.current) {
        socketRef.current.emit('reject_friend_request', { senderId, requestId })
      }

      return true
    } catch {
      return false
    }
  }, [accessToken])

  const removeFriendAction = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      const res = await fetch(`${API_URL}/api/social/friends/${targetUserId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) return false

      removeFriend(targetUserId)
      updateUserFriendshipStatus(targetUserId, 'none')

      if (socketRef.current) {
        socketRef.current.emit('remove_friend', { targetId: targetUserId })
      }

      return true
    } catch {
      return false
    }
  }, [accessToken])

  // ==========================================
  // BLOCK SYSTEM
  // ==========================================

  const blockUser = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      const res = await fetch(`${API_URL}/api/social/users/${targetUserId}/block`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) return false

      removeFriend(targetUserId)
      updateUserFriendshipStatus(targetUserId, 'none')

      if (socketRef.current) {
        socketRef.current.emit('block_user', { targetId: targetUserId })
      }

      return true
    } catch {
      return false
    }
  }, [accessToken])

  const unblockUser = useCallback(async (targetUserId: string): Promise<boolean> => {
    if (!accessToken) return false

    try {
      const res = await fetch(`${API_URL}/api/social/users/${targetUserId}/block`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      })

      if (!res.ok) return false

      if (socketRef.current) {
        socketRef.current.emit('unblock_user', { targetId: targetUserId })
      }

      return true
    } catch {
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
      const res = await fetch(`${API_URL}/api/social/users/${targetUserId}/report`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason, description }),
      })

      return res.ok
    } catch {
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
