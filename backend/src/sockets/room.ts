import { Server, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'
import { nanoid } from 'nanoid'
import { roomPresence, onlineUsers, type RoomMemberMeta } from '../services/redis.js'
import { socketJwtMiddleware, assertNotBanned } from '../middleware/socket-auth.js'
import { sanitizeMessage } from '../utils/sanitize.js'
import { config } from '../config/index.js'

const prisma = new PrismaClient()

// Rate limit map: userId -> last message timestamp
const msgRateMap = new Map<string, number>()
const RATE_LIMIT_MS = 500 // 500ms minimum between messages

export function setupRoomSocket(io: Server) {
  const roomNamespace = io.of('/room')

  // Apply JWT middleware — allows unauthenticated guests, rejects tampered tokens
  roomNamespace.use(socketJwtMiddleware)

  roomNamespace.on('connection', async (socket: Socket) => {
    // Resolve user identity from verified JWT or treat as guest
    const auth = socket.data.auth as { userId: string; isGuest: boolean; role: string } | null
    const userId: string | null = auth?.userId || null
    const isGuest: boolean = auth?.isGuest ?? true

    // If a registered user token was provided, verify not banned
    if (userId && !isGuest) {
      const allowed = await assertNotBanned(userId)
      if (!allowed) {
        socket.emit('roomError', { message: 'Account banned' })
        socket.disconnect()
        return
      }
    }

    // Build display meta (populated on joinRoom)
    let currentRoomId: string | null = null
    let currentMeta: RoomMemberMeta | null = null

    // ==========================================
    // JOIN ROOM
    // ==========================================

    socket.on('joinRoom', async (data: {
      roomName?: string
      displayName?: string
      avatar?: string
      gender?: string
      country?: string
    }) => {
      try {
        const roomName = data.roomName || 'global'

        // Upsert room in DB
        const room = await prisma.room.upsert({
          where: { name: roomName },
          update: {},
          create: { name: roomName, description: 'General talk room' },
        })

        currentRoomId = room.id

        // Build meta
        let displayName = data.displayName
        let avatarUrl = data.avatar
        let gender = data.gender
        let country = data.country

        if (userId && !isGuest) {
          const user = await prisma.user.findUnique({
            where: { id: userId },
            include: { profile: true },
          })
          if (user) {
            displayName = displayName || user.username
            avatarUrl = avatarUrl || user.avatar || undefined
            gender = gender || user.profile?.gender || undefined
            country = country || user.profile?.country || undefined
          }
        }

        displayName = displayName || `Guest_${nanoid(4).toUpperCase()}`

        currentMeta = {
          userId: userId || `anon_${socket.id}`,
          username: displayName,
          avatar: avatarUrl,
          isGuest: !userId || isGuest,
          gender,
          country,
          joinedAt: Date.now(),
          socketId: socket.id,
        }

        // Store in Redis
        await roomPresence.join(room.id, currentMeta)

        // Join socket room
        socket.join(`room:${room.id}`)

        // Send current user list to the joining socket
        const members = await roomPresence.getMembers(room.id)
        socket.emit('roomUsersUpdated', { users: members, count: members.length })

        // Broadcast join notification to room
        const joinMsg = {
          id: `sys_${nanoid(10)}`,
          type: 'join',
          content: `${displayName} joined the room`,
          user: currentMeta,
          createdAt: new Date().toISOString(),
        }
        roomNamespace.to(`room:${room.id}`).emit('roomSystemMessage', joinMsg)

        // Broadcast updated user list to all in room
        roomNamespace.to(`room:${room.id}`).emit('roomUsersUpdated', {
          users: members,
          count: members.length,
        })

        // Persist join event in DB (only for logged-in users)
        if (userId && !isGuest) {
          await prisma.roomMessage.create({
            data: {
              roomId: room.id,
              userId,
              content: `${displayName} joined`,
              type: 'join',
            },
          })
        }

        // Confirm join to socket
        socket.emit('joinedRoom', {
          roomId: room.id,
          roomName: room.name,
          meta: currentMeta,
        })
      } catch (err) {
        console.error('[Room] joinRoom error:', err)
        socket.emit('roomError', {
          message: 'Failed to join room',
          detail: config.NODE_ENV === 'development' && err instanceof Error ? err.message : undefined,
        })
      }
    })

    // ==========================================
    // LEAVE ROOM
    // ==========================================

    socket.on('leaveRoom', async () => {
      if (!currentRoomId || !currentMeta) return
      await handleLeave()
    })

    // ==========================================
    // ROOM MESSAGE (public)
    // ==========================================

    socket.on('roomMessage', async (data: { content: string }) => {
      if (!currentRoomId || !currentMeta) {
        socket.emit('roomError', { message: 'Not in a room' })
        return
      }

      let content = (data.content || '').trim().slice(0, 1000)
      if (!content) return

      // Sanitize message content to prevent XSS
      content = sanitizeMessage(content)
      if (!content) return

      // Rate limiting
      const last = msgRateMap.get(currentMeta.userId) || 0
      const now = Date.now()
      if (now - last < RATE_LIMIT_MS) {
        socket.emit('roomError', { message: 'Slow down!' })
        return
      }
      msgRateMap.set(currentMeta.userId, now)

      const msg = {
        id: `msg_${nanoid(12)}`,
        type: 'text' as const,
        content,
        user: currentMeta,
        createdAt: new Date().toISOString(),
      }

      // Broadcast to room
      roomNamespace.to(`room:${currentRoomId}`).emit('roomMessage', msg)

      // Persist in DB
      try {
        await prisma.roomMessage.create({
          data: {
            roomId: currentRoomId,
            userId: userId || undefined,
            guestName: currentMeta.isGuest ? currentMeta.username : undefined,
            guestAvatar: currentMeta.isGuest ? currentMeta.avatar : undefined,
            content,
            type: 'text',
          },
        })
      } catch (err) {
        console.error('[Room] persist roomMessage error:', err)
      }
    })

    // ==========================================
    // ROOM TYPING
    // ==========================================

    socket.on('userTyping', () => {
      if (!currentRoomId || !currentMeta) return
      socket.to(`room:${currentRoomId}`).emit('userTyping', {
        userId: currentMeta.userId,
        username: currentMeta.username,
      })
    })

    socket.on('userStoppedTyping', () => {
      if (!currentRoomId || !currentMeta) return
      socket.to(`room:${currentRoomId}`).emit('userStoppedTyping', {
        userId: currentMeta.userId,
      })
    })

    // ==========================================
    // PRIVATE POPUP CHAT (room-scoped)
    // ==========================================

    socket.on('openPrivateChat', async (data: { targetUserId: string }) => {
      if (!currentMeta) return
      // Look up target socket
      const targetSocketId = await onlineUsers.getSocketId(data.targetUserId)
      if (!targetSocketId) {
        // Try room members for guests
        const members = currentRoomId ? await roomPresence.getMembers(currentRoomId) : []
        const target = members.find((m) => m.userId === data.targetUserId)
        if (target?.socketId) {
          roomNamespace.to(target.socketId).emit('privateChatOpened', {
            fromUser: currentMeta,
          })
        }
        return
      }
      roomNamespace.to(targetSocketId).emit('privateChatOpened', {
        fromUser: currentMeta,
      })
    })

    socket.on('sendPrivateMessage', async (data: {
      toUserId: string
      content: string
      tempId?: string
    }) => {
      if (!currentMeta) return
      let content = (data.content || '').trim().slice(0, 2000)
      if (!content) return

      // Sanitize message content to prevent XSS
      content = sanitizeMessage(content)
      if (!content) return

      // Rate limiting per user
      const rateKey = `rpc_${currentMeta.userId}`
      const last = msgRateMap.get(rateKey) || 0
      const now = Date.now()
      if (now - last < RATE_LIMIT_MS) return
      msgRateMap.set(rateKey, now)

      const msg = {
        id: `rpc_${nanoid(12)}`,
        content,
        fromUser: currentMeta,
        toUserId: data.toUserId,
        tempId: data.tempId,
        createdAt: new Date().toISOString(),
      }

      // Deliver to sender (confirmation)
      socket.emit('receivePrivateMessage', msg)

      // Deliver to recipient — try registered user socket first
      const targetSocketId = await onlineUsers.getSocketId(data.toUserId)
      if (targetSocketId) {
        roomNamespace.to(targetSocketId).emit('receivePrivateMessage', msg)
        return
      }
      // Fallback: guest may be in same room
      if (currentRoomId) {
        const members = await roomPresence.getMembers(currentRoomId)
        const target = members.find((m) => m.userId === data.toUserId)
        if (target?.socketId) {
          roomNamespace.to(target.socketId).emit('receivePrivateMessage', msg)
        }
      }
    })

    socket.on('privateTypingStart', async (data: { toUserId: string }) => {
      if (!currentMeta) return
      const targetSocketId = await onlineUsers.getSocketId(data.toUserId)
      const payload = { fromUserId: currentMeta.userId }
      if (targetSocketId) {
        roomNamespace.to(targetSocketId).emit('privateTypingStart', payload)
      } else if (currentRoomId) {
        const members = await roomPresence.getMembers(currentRoomId)
        const target = members.find((m) => m.userId === data.toUserId)
        if (target?.socketId) roomNamespace.to(target.socketId).emit('privateTypingStart', payload)
      }
    })

    socket.on('privateTypingStop', async (data: { toUserId: string }) => {
      if (!currentMeta) return
      const targetSocketId = await onlineUsers.getSocketId(data.toUserId)
      const payload = { fromUserId: currentMeta.userId }
      if (targetSocketId) {
        roomNamespace.to(targetSocketId).emit('privateTypingStop', payload)
      } else if (currentRoomId) {
        const members = await roomPresence.getMembers(currentRoomId)
        const target = members.find((m) => m.userId === data.toUserId)
        if (target?.socketId) roomNamespace.to(target.socketId).emit('privateTypingStop', payload)
      }
    })

    // ==========================================
    // DISCONNECT
    // ==========================================

    socket.on('disconnect', async () => {
      await handleLeave()
    })

    async function handleLeave() {
      if (!currentRoomId || !currentMeta) return
      try {
        await roomPresence.leave(currentRoomId, currentMeta.userId, socket.id)
        socket.leave(`room:${currentRoomId}`)

        // Notify room
        const leaveMsg = {
          id: `sys_${nanoid(10)}`,
          type: 'leave',
          content: `${currentMeta.username} left the room`,
          user: currentMeta,
          createdAt: new Date().toISOString(),
        }
        roomNamespace.to(`room:${currentRoomId}`).emit('roomSystemMessage', leaveMsg)

        // Broadcast updated user list
        const members = await roomPresence.getMembers(currentRoomId)
        roomNamespace.to(`room:${currentRoomId}`).emit('roomUsersUpdated', {
          users: members,
          count: members.length,
        })

        currentRoomId = null
        currentMeta = null
      } catch (err) {
        console.error('[Room] handleLeave error:', err)
      }
    }
  })

  return roomNamespace
}
