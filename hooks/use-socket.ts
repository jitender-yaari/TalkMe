'use client'

import { useEffect, useCallback, useRef } from 'react'
import { socketService } from '@/lib/socket'
import { useChatStore } from '@/store/chat-store'
import { useAuthStore } from '@/store/auth-store'
import type { Message } from '@/types'

export function useSocket() {
  const { accessToken } = useAuthStore()
  const {
    setConnectionStatus,
    setChatState,
    setCurrentRoomId,
    addMessage,
    setPartnerId,
    setPartnerTyping,
    setOnlineCount,
    clearMessages,
    soundEnabled,
  } = useChatStore()
  
  const audioRef = useRef<HTMLAudioElement | null>(null)

  const playNotificationSound = useCallback(() => {
    if (soundEnabled && audioRef.current) {
      audioRef.current.currentTime = 0
      audioRef.current.play().catch(() => {})
    }
  }, [soundEnabled])

  const connect = useCallback(() => {
    socketService.connect(accessToken || undefined)
    
    socketService.on('connect', () => {
      setConnectionStatus('connected')
    })

    socketService.on('disconnect', () => {
      setConnectionStatus('disconnected')
      setChatState('disconnected')
    })

    socketService.on('reconnecting', () => {
      setConnectionStatus('reconnecting')
    })

    socketService.on('matchFound', (data: { roomId: string; partnerId: string }) => {
      setCurrentRoomId(data.roomId)
      setPartnerId(data.partnerId)
      setChatState('matched')
      clearMessages()
      
      // Add system message
      addMessage({
        id: `sys_${Date.now()}`,
        content: 'You are now connected with a stranger. Say hi!',
        senderId: 'system',
        roomId: data.roomId,
        timestamp: new Date(),
        status: 'delivered',
        type: 'system',
      })
      
      playNotificationSound()
      
      // Transition to chatting after animation
      setTimeout(() => setChatState('chatting'), 500)
    })

    socketService.on('receiveMessage', (message: Message) => {
      addMessage(message)
      playNotificationSound()
    })

    socketService.on('partnerTyping', (isTyping: boolean) => {
      setPartnerTyping(isTyping)
    })

    socketService.on('partnerLeft', () => {
      addMessage({
        id: `sys_${Date.now()}`,
        content: 'Stranger has disconnected.',
        senderId: 'system',
        roomId: useChatStore.getState().currentRoomId || '',
        timestamp: new Date(),
        status: 'delivered',
        type: 'system',
      })
      setChatState('disconnected')
      setPartnerTyping(false)
    })

    socketService.on('onlineCount', (count: number) => {
      setOnlineCount(count)
    })

    socketService.on('error', (error: string) => {
      console.error('Socket error:', error)
    })
  }, [
    accessToken,
    setConnectionStatus,
    setChatState,
    setCurrentRoomId,
    addMessage,
    setPartnerId,
    setPartnerTyping,
    setOnlineCount,
    clearMessages,
    playNotificationSound,
  ])

  const disconnect = useCallback(() => {
    socketService.disconnect()
  }, [])

  const joinQueue = useCallback(() => {
    setChatState('searching')
    socketService.joinQueue()
  }, [setChatState])

  const leaveQueue = useCallback(() => {
    setChatState('idle')
    socketService.leaveQueue()
  }, [setChatState])

  const sendMessage = useCallback((content: string) => {
    const roomId = useChatStore.getState().currentRoomId
    const user = useAuthStore.getState().user
    
    if (!roomId || !content.trim() || !user) return

    const message: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      content: content.trim(),
      senderId: user.id,
      roomId,
      timestamp: new Date(),
      status: 'sending',
      type: 'text',
    }

    addMessage(message)
    socketService.emit('sendMessage', message)
  }, [addMessage])

  const nextMatch = useCallback(() => {
    const roomId = useChatStore.getState().currentRoomId
    if (roomId) {
      socketService.leaveRoom(roomId)
    }
    clearMessages()
    setChatState('searching')
    socketService.nextMatch()
  }, [clearMessages, setChatState])

  const stopChat = useCallback(() => {
    const roomId = useChatStore.getState().currentRoomId
    if (roomId) {
      socketService.leaveRoom(roomId)
    }
    clearMessages()
    setChatState('idle')
    setCurrentRoomId(null)
    setPartnerId(null)
  }, [clearMessages, setChatState, setCurrentRoomId, setPartnerId])

  const startTyping = useCallback(() => {
    const roomId = useChatStore.getState().currentRoomId
    if (roomId) {
      socketService.startTyping(roomId)
    }
  }, [])

  const stopTyping = useCallback(() => {
    const roomId = useChatStore.getState().currentRoomId
    if (roomId) {
      socketService.stopTyping(roomId)
    }
  }, [])

  useEffect(() => {
    // Create audio element for notifications
    audioRef.current = new Audio('/notification.mp3')
    audioRef.current.volume = 0.5
  }, [])

  return {
    connect,
    disconnect,
    joinQueue,
    leaveQueue,
    sendMessage,
    nextMatch,
    stopChat,
    startTyping,
    stopTyping,
    isConnected: socketService.isConnected,
  }
}
