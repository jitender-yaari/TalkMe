import { Server, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'
import { requireSocketAuth, assertNotBanned, assertConversationAccess, assertNotBlocked } from '../middleware/socket-auth.js'

const prisma = new PrismaClient()

// Track which users are in which conversation rooms (in-memory per process)
const userConversations = new Map<string, Set<string>>()

export function setupMessagingSocket(io: Server) {
  const messagingNamespace = io.of('/messaging')

  // ── Auth middleware: reject unauthenticated sockets ────────────────────
  messagingNamespace.use(requireSocketAuth)

  messagingNamespace.on('connection', async (socket: Socket) => {
    const auth = socket.data.auth as { userId: string; isGuest: boolean; role: string }
    const userId = auth.userId

    // Guests cannot access private messaging
    if (auth.isGuest) {
      socket.emit('error', { message: 'Guests cannot use private messaging' })
      socket.disconnect()
      return
    }

    // Verify user is not banned
    const allowed = await assertNotBanned(userId)
    if (!allowed) {
      socket.emit('error', { message: 'Account banned' })
      socket.disconnect()
      return
    }

    console.log(`[Messaging] User ${userId} connected`)

    // Join user's personal room for notifications
    socket.join(`user:${userId}`)

    // ── Join a conversation room ──────────────────────────────────────────

    socket.on('join_conversation', async (conversationId: string) => {
      try {
        if (!conversationId || typeof conversationId !== 'string') {
          socket.emit('error', { message: 'Invalid conversation ID' })
          return
        }

        // RBAC: verify user is part of this conversation
        const hasAccess = await assertConversationAccess(conversationId, userId)
        if (!hasAccess) {
          socket.emit('error', { message: 'Conversation not found' })
          return
        }

        const conversation = await prisma.conversation.findFirst({
          where: { id: conversationId },
          select: { user1Id: true, user2Id: true },
        })
        if (!conversation) return

        socket.join(`conversation:${conversationId}`)

        if (!userConversations.has(userId)) {
          userConversations.set(userId, new Set())
        }
        userConversations.get(userId)!.add(conversationId)

        const partnerId = conversation.user1Id === userId
          ? conversation.user2Id
          : conversation.user1Id

        messagingNamespace.to(`user:${partnerId}`).emit('partner_viewing', {
          conversationId,
          userId,
        })
      } catch (error) {
        console.error('[Messaging] Join conversation error:', error)
        socket.emit('error', { message: 'Failed to join conversation' })
      }
    })

    // ── Leave a conversation room ─────────────────────────────────────────

    socket.on('leave_conversation', (conversationId: string) => {
      socket.leave(`conversation:${conversationId}`)
      userConversations.get(userId)?.delete(conversationId)
    })

    // ── Send a direct message ─────────────────────────────────────────────

    socket.on('send_message', async (data: {
      conversationId: string
      content: string
      type?: 'text' | 'image'
      tempId?: string
    }) => {
      try {
        const { conversationId, tempId } = data
        const content = (data.content || '').trim().slice(0, 2000)
        const type = data.type === 'image' ? 'image' : 'text'

        if (!content) return

        // Validate conversation access
        const hasAccess = await assertConversationAccess(conversationId, userId)
        if (!hasAccess) {
          socket.emit('message_error', { tempId, error: 'Conversation not found' })
          return
        }

        const conversation = await prisma.conversation.findFirst({
          where: { id: conversationId },
          select: { user1Id: true, user2Id: true },
        })
        if (!conversation) return

        const partnerId = conversation.user1Id === userId
          ? conversation.user2Id
          : conversation.user1Id

        // Block check
        const notBlocked = await assertNotBlocked(userId, partnerId)
        if (!notBlocked) {
          socket.emit('message_error', { tempId, error: 'Cannot message this user' })
          return
        }

        const isUser1 = conversation.user1Id === userId

        // Persist message + update conversation atomically
        const [message] = await prisma.$transaction([
          prisma.directMessage.create({
            data: {
              conversationId,
              senderId: userId,
              content,
              type,
            },
            include: {
              sender: { select: { id: true, username: true, avatar: true } },
            },
          }),
          prisma.conversation.update({
            where: { id: conversationId },
            data: {
              lastMessageAt: new Date(),
              lastMessagePreview: content.slice(0, 100),
              [isUser1 ? 'user2Unread' : 'user1Unread']: { increment: 1 },
              [isUser1 ? 'user2DeletedAt' : 'user1DeletedAt']: null,
            },
          }),
        ])

        // Emit to conversation room (confirmed message)
        messagingNamespace.to(`conversation:${conversationId}`).emit('new_message', {
          ...message,
          tempId,
        })

        // Notification to partner's personal room
        messagingNamespace.to(`user:${partnerId}`).emit('message_notification', {
          conversationId,
          message,
          senderId: userId,
        })
      } catch (error) {
        console.error('[Messaging] Send message error:', error)
        socket.emit('message_error', { tempId: data.tempId, error: 'Failed to send message' })
      }
    })

    // ── Typing indicators ────────────────────────────────────────────────

    socket.on('typing_start', async (conversationId: string) => {
      try {
        const hasAccess = await assertConversationAccess(conversationId, userId)
        if (!hasAccess) return

        socket.to(`conversation:${conversationId}`).emit('partner_typing', {
          conversationId,
          userId,
        })
      } catch (error) {
        console.error('[Messaging] Typing start error:', error)
      }
    })

    socket.on('typing_stop', async (conversationId: string) => {
      try {
        const hasAccess = await assertConversationAccess(conversationId, userId)
        if (!hasAccess) return

        socket.to(`conversation:${conversationId}`).emit('partner_stopped_typing', {
          conversationId,
          userId,
        })
      } catch (error) {
        console.error('[Messaging] Typing stop error:', error)
      }
    })

    // ── Mark messages as read ────────────────────────────────────────────

    socket.on('mark_read', async (conversationId: string) => {
      try {
        const hasAccess = await assertConversationAccess(conversationId, userId)
        if (!hasAccess) return

        const conversation = await prisma.conversation.findFirst({
          where: { id: conversationId },
          select: { user1Id: true, user2Id: true },
        })
        if (!conversation) return

        const isUser1 = conversation.user1Id === userId
        const partnerId = isUser1 ? conversation.user2Id : conversation.user1Id

        await prisma.$transaction([
          prisma.directMessage.updateMany({
            where: {
              conversationId,
              senderId: partnerId,
              readAt: null,
            },
            data: { readAt: new Date() },
          }),
          prisma.conversation.update({
            where: { id: conversationId },
            data: isUser1 ? { user1Unread: 0 } : { user2Unread: 0 },
          }),
        ])

        messagingNamespace.to(`user:${partnerId}`).emit('messages_read', {
          conversationId,
          readBy: userId,
          readAt: new Date(),
        })
      } catch (error) {
        console.error('[Messaging] Mark read error:', error)
      }
    })

    // ── Disconnect ────────────────────────────────────────────────────────

    socket.on('disconnect', () => {
      const conversations = userConversations.get(userId)
      if (conversations) {
        conversations.forEach((convId) => socket.leave(`conversation:${convId}`))
        userConversations.delete(userId)
      }
      console.log(`[Messaging] User ${userId} disconnected`)
    })
  })

  return messagingNamespace
}
