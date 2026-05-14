'use client'

import { useEffect, useRef, useCallback } from 'react'
import { io, Socket } from 'socket.io-client'
import { useAuthStore } from '@/store/auth-store'
import { useRoomStore } from '@/store/room-store'
import type { RoomMember, RoomMessage, PrivateChatMessage } from '@/types'

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  process.env.NEXT_PUBLIC_WS_URL ||
  'http://localhost:3001'

// Debounce for typing events
function useDebouncedCallback(fn: () => void, delay: number) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  return useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(fn, delay)
  }, [fn, delay])
}

export function useRoom() {
  const socketRef = useRef<Socket | null>(null)
  const typingTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({})

  const { user, accessToken, isGuest } = useAuthStore()
  const store = useRoomStore()

  // ==========================================
  // CONNECT & BIND SOCKET
  // ==========================================
  const connect = useCallback(() => {
    if (socketRef.current?.connected) return

    const socket = io(`${SOCKET_URL}/room`, {
      auth: {
        userId: user?.id || null,
        isGuest: isGuest || !user,
        token: accessToken || undefined,
      },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
    })

    socketRef.current = socket

    // ---- Room events ----
    socket.on('joinedRoom', (data: { roomId: string; roomName: string; meta: RoomMember }) => {
      store.setJoined(data.roomId, data.roomName, data.meta)
    })

    socket.on('roomUsersUpdated', (data: { users: RoomMember[]; count: number }) => {
      store.setMembers(data.users, data.count)
    })

    socket.on('roomMessage', (msg: RoomMessage) => {
      store.addRoomMessage(msg)
    })

    socket.on('roomSystemMessage', (msg: RoomMessage) => {
      store.addRoomMessage(msg)
    })

    socket.on('userTyping', (data: { userId: string; username: string }) => {
      store.setTypingUser(data.userId, data.username)
      // Auto-clear after 3s
      if (typingTimers.current[data.userId]) clearTimeout(typingTimers.current[data.userId])
      typingTimers.current[data.userId] = setTimeout(() => {
        store.removeTypingUser(data.userId)
      }, 3000)
    })

    socket.on('userStoppedTyping', (data: { userId: string }) => {
      if (typingTimers.current[data.userId]) clearTimeout(typingTimers.current[data.userId])
      store.removeTypingUser(data.userId)
    })

    socket.on('roomError', (data: { message: string; detail?: string }) => {
      console.error('[Room] Socket error:', data.detail || data.message)
      store.setConnecting(false)
    })

    // ---- Private chat events ----
    socket.on('privateChatOpened', (data: { fromUser: RoomMember }) => {
      store.openPrivateChat(data.fromUser)
    })

    socket.on('receivePrivateMessage', (msg: PrivateChatMessage) => {
      store.addPrivateMessage(msg)
    })

    socket.on('privateTypingStart', (data: { fromUserId: string }) => {
      store.setPrivateTyping(data.fromUserId, true)
    })

    socket.on('privateTypingStop', (data: { fromUserId: string }) => {
      store.setPrivateTyping(data.fromUserId, false)
    })

    socket.on('disconnect', () => {
      store.setLeft()
    })

    socket.on('connect_error', (err) => {
      console.error('[Room] Connection error:', err.message)
      store.setConnecting(false)
    })
  }, [user, accessToken, isGuest, store])

  const disconnect = useCallback(() => {
    socketRef.current?.disconnect()
    socketRef.current = null
    store.setLeft()
  }, [store])

  // ==========================================
  // ROOM ACTIONS
  // ==========================================

  const joinRoom = useCallback((opts?: {
    displayName?: string
    avatar?: string
    gender?: string
    country?: string
    roomName?: string
  }) => {
    if (!socketRef.current?.connected) {
      connect()
      // Wait for connect then join
      socketRef.current?.once('connect', () => {
        socketRef.current?.emit('joinRoom', opts || {})
      })
      return
    }
    store.setConnecting(true)
    socketRef.current.emit('joinRoom', opts || {})
  }, [connect, store])

  const leaveRoom = useCallback(() => {
    socketRef.current?.emit('leaveRoom')
    store.setLeft()
  }, [store])

  const sendRoomMessage = useCallback((content: string) => {
    if (!socketRef.current?.connected || !store.isJoined) return
    socketRef.current.emit('roomMessage', { content })
  }, [store.isJoined])

  const sendTyping = useCallback(() => {
    if (!socketRef.current?.connected || !store.isJoined) return
    socketRef.current.emit('userTyping')
  }, [store.isJoined])

  const sendStopTyping = useCallback(() => {
    if (!socketRef.current?.connected || !store.isJoined) return
    socketRef.current.emit('userStoppedTyping')
  }, [store.isJoined])

  // ==========================================
  // PRIVATE CHAT ACTIONS
  // ==========================================

  const openPrivateChat = useCallback((withUser: RoomMember) => {
    store.openPrivateChat(withUser)
    socketRef.current?.emit('openPrivateChat', { targetUserId: withUser.userId })
  }, [store])

  const sendPrivateMessage = useCallback((toUserId: string, content: string) => {
    if (!socketRef.current?.connected) return
    const tempId = `tmp_${Date.now()}_${Math.random().toString(36).slice(2)}`
    socketRef.current.emit('sendPrivateMessage', { toUserId, content, tempId })
  }, [])

  const sendPrivateTypingStart = useCallback((toUserId: string) => {
    socketRef.current?.emit('privateTypingStart', { toUserId })
  }, [])

  const sendPrivateTypingStop = useCallback((toUserId: string) => {
    socketRef.current?.emit('privateTypingStop', { toUserId })
  }, [])

  // ==========================================
  // CLEANUP
  // ==========================================

  useEffect(() => {
    return () => {
      Object.values(typingTimers.current).forEach(clearTimeout)
    }
  }, [])

  return {
    socket: socketRef.current,
    connect,
    disconnect,
    joinRoom,
    leaveRoom,
    sendRoomMessage,
    sendTyping,
    sendStopTyping,
    openPrivateChat,
    sendPrivateMessage,
    sendPrivateTypingStart,
    sendPrivateTypingStop,
  }
}
