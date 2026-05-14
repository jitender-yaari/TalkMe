import { io, Socket } from 'socket.io-client'
import type { Message } from '@/types'

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  process.env.NEXT_PUBLIC_WS_URL ||
  'http://localhost:3001'

class SocketService {
  private socket: Socket | null = null
  private listeners: Map<string, Set<(...args: unknown[]) => void>> = new Map()

  connect(token?: string) {
    if (this.socket?.connected) return

    this.socket = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      auth: token ? { token } : undefined,
      transports: ['websocket', 'polling'],
    })

    // Re-attach existing listeners
    this.listeners.forEach((callbacks, event) => {
      callbacks.forEach(callback => {
        this.socket?.on(event, callback as (...args: unknown[]) => void)
      })
    })

    return this.socket
  }

  disconnect() {
    this.socket?.disconnect()
    this.socket = null
  }

  getSocket() {
    return this.socket
  }

  isConnected() {
    return this.socket?.connected ?? false
  }

  on<T>(event: string, callback: (data: T) => void) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set())
    }
    const listener = callback as (...args: unknown[]) => void
    this.listeners.get(event)?.add(listener)
    this.socket?.on(event, listener)
    
    return () => {
      this.listeners.get(event)?.delete(listener)
      this.socket?.off(event, listener)
    }
  }

  off(event: string, callback: (...args: unknown[]) => void) {
    this.listeners.get(event)?.delete(callback)
    this.socket?.off(event, callback)
  }

  emit(event: string, ...args: unknown[]) {
    this.socket?.emit(event, ...args)
  }

  // Chat specific methods
  joinQueue() {
    this.emit('joinQueue')
  }

  leaveQueue() {
    this.emit('leaveQueue')
  }

  sendMessage(roomId: string, content: string) {
    const message: Partial<Message> = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
      content,
      roomId,
      timestamp: new Date(),
      status: 'sending',
      type: 'text',
    }
    this.emit('sendMessage', message)
    return message
  }

  startTyping(roomId: string) {
    this.emit('typing', roomId)
  }

  stopTyping(roomId: string) {
    this.emit('stopTyping', roomId)
  }

  leaveRoom(roomId: string) {
    this.emit('leaveRoom', roomId)
  }

  nextMatch() {
    this.emit('nextMatch')
  }
}

export const socketService = new SocketService()
