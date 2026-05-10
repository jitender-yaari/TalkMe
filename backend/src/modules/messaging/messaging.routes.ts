import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { sanitizeMessage } from '../../utils/sanitize.js'

const prisma = new PrismaClient()

// Validation schemas
const createConversationSchema = z.object({
  userId: z.string().min(1),
  message: z.string().min(1).max(2000).optional(),
})

const sendMessageSchema = z.object({
  content: z.string().min(1).max(2000),
  type: z.enum(['text', 'image']).default('text'),
})

const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().min(1).max(50).default(20),
})

export async function messagingRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook('preHandler', fastify.authenticate)

  // Get all conversations for current user
  fastify.get('/conversations', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { cursor, limit } = paginationSchema.parse(request.query)

      const conversations = await prisma.conversation.findMany({
        where: {
          OR: [
            { user1Id: userId, user1DeletedAt: null },
            { user2Id: userId, user2DeletedAt: null },
          ],
        },
        include: {
          user1: {
            select: {
              id: true,
              username: true,
              avatar: true,
              lastSeen: true,
            },
          },
          user2: {
            select: {
              id: true,
              username: true,
              avatar: true,
              lastSeen: true,
            },
          },
        },
        orderBy: { lastMessageAt: 'desc' },
        take: limit + 1,
        ...(cursor && {
          cursor: { id: cursor },
          skip: 1,
        }),
      })

      const hasMore = conversations.length > limit
      const items = hasMore ? conversations.slice(0, -1) : conversations

      // Transform to add partner info and unread count
      const transformed = items.map((conv) => {
        const isUser1 = conv.user1Id === userId
        const partner = isUser1 ? conv.user2 : conv.user1
        const unreadCount = isUser1 ? conv.user1Unread : conv.user2Unread
        const isArchived = isUser1 ? conv.user1Archived : conv.user2Archived

        return {
          id: conv.id,
          partner,
          lastMessageAt: conv.lastMessageAt,
          lastMessagePreview: conv.lastMessagePreview,
          unreadCount,
          isArchived,
          createdAt: conv.createdAt,
        }
      })

      return reply.send({
        conversations: transformed,
        nextCursor: hasMore ? items[items.length - 1].id : null,
      })
    } catch (error) {
      console.error('Get conversations error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Get or create conversation with a user
  fastify.post('/conversations', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const currentUserId = (request.user as { userId: string }).userId
      const { userId: targetUserId, message } = createConversationSchema.parse(request.body)

      // Can't message yourself
      if (currentUserId === targetUserId) {
        return reply.status(400).send({ error: 'Cannot message yourself' })
      }

      // Check if target user exists and is not a guest
      const targetUser = await prisma.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, username: true, avatar: true, isGuest: true },
      })

      if (!targetUser) {
        return reply.status(404).send({ error: 'User not found' })
      }

      if (targetUser.isGuest) {
        return reply.status(400).send({ error: 'Cannot message guest users' })
      }

      // Check if blocked
      const isBlocked = await prisma.blockedUser.findFirst({
        where: {
          OR: [
            { blockerId: currentUserId, blockedUserId: targetUserId },
            { blockerId: targetUserId, blockedUserId: currentUserId },
          ],
        },
      })

      if (isBlocked) {
        return reply.status(403).send({ error: 'Cannot message this user' })
      }

      // Find existing conversation (check both orderings)
      let conversation = await prisma.conversation.findFirst({
        where: {
          OR: [
            { user1Id: currentUserId, user2Id: targetUserId },
            { user1Id: targetUserId, user2Id: currentUserId },
          ],
        },
      })

      // Create new conversation if doesn't exist
      if (!conversation) {
        conversation = await prisma.conversation.create({
          data: {
            user1Id: currentUserId,
            user2Id: targetUserId,
          },
        })
      } else {
        // Restore if previously deleted
        const isUser1 = conversation.user1Id === currentUserId
        await prisma.conversation.update({
          where: { id: conversation.id },
          data: isUser1 
            ? { user1DeletedAt: null, user1Archived: false }
            : { user2DeletedAt: null, user2Archived: false },
        })
      }

      // Send initial message if provided
      if (message) {
        const isUser1 = conversation.user1Id === currentUserId
        
        await prisma.$transaction([
          prisma.directMessage.create({
            data: {
              conversationId: conversation.id,
              senderId: currentUserId,
              content: message,
              type: 'text',
            },
          }),
          prisma.conversation.update({
            where: { id: conversation.id },
            data: {
              lastMessageAt: new Date(),
              lastMessagePreview: message.slice(0, 100),
              [isUser1 ? 'user2Unread' : 'user1Unread']: { increment: 1 },
            },
          }),
        ])
      }

      return reply.status(201).send({
        conversation: {
          id: conversation.id,
          partner: targetUser,
        },
      })
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: error.errors })
      }
      console.error('Create conversation error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Get messages for a conversation
  fastify.get('/conversations/:id/messages', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { id: conversationId } = request.params as { id: string }
      const { cursor, limit } = paginationSchema.parse(request.query)

      // Verify user is part of conversation
      const conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          OR: [{ user1Id: userId }, { user2Id: userId }],
        },
        include: {
          user1: { select: { id: true, username: true, avatar: true, lastSeen: true } },
          user2: { select: { id: true, username: true, avatar: true, lastSeen: true } },
        },
      })

      if (!conversation) {
        return reply.status(404).send({ error: 'Conversation not found' })
      }

      const isUser1 = conversation.user1Id === userId
      const deletedAt = isUser1 ? conversation.user1DeletedAt : conversation.user2DeletedAt

      // Get messages (excluding those before user's delete time)
      const messages = await prisma.directMessage.findMany({
        where: {
          conversationId,
          deletedAt: null,
          ...(deletedAt && { createdAt: { gt: deletedAt } }),
        },
        include: {
          sender: {
            select: { id: true, username: true, avatar: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        take: limit + 1,
        ...(cursor && {
          cursor: { id: cursor },
          skip: 1,
        }),
      })

      const hasMore = messages.length > limit
      const items = hasMore ? messages.slice(0, -1) : messages

      // Mark messages as read
      await prisma.$transaction([
        prisma.directMessage.updateMany({
          where: {
            conversationId,
            senderId: { not: userId },
            readAt: null,
          },
          data: { readAt: new Date() },
        }),
        prisma.conversation.update({
          where: { id: conversationId },
          data: isUser1 ? { user1Unread: 0 } : { user2Unread: 0 },
        }),
      ])

      const partner = isUser1 ? conversation.user2 : conversation.user1

      return reply.send({
        messages: items.reverse(), // Return in chronological order
        partner,
        nextCursor: hasMore ? items[items.length - 1].id : null,
      })
    } catch (error) {
      console.error('Get messages error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Send a message
  fastify.post('/conversations/:id/messages', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { id: conversationId } = request.params as { id: string }
      const parsed = sendMessageSchema.parse(request.body)
      const content = sanitizeMessage(parsed.content)
      const type = parsed.type

      if (!content) {
        return reply.status(400).send({ error: 'Message content cannot be empty' })
      }

      // Verify user is part of conversation
      const conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          OR: [{ user1Id: userId }, { user2Id: userId }],
        },
      })

      if (!conversation) {
        return reply.status(404).send({ error: 'Conversation not found' })
      }

      // Check if blocked
      const partnerId = conversation.user1Id === userId 
        ? conversation.user2Id 
        : conversation.user1Id

      const isBlocked = await prisma.blockedUser.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedUserId: partnerId },
            { blockerId: partnerId, blockedUserId: userId },
          ],
        },
      })

      if (isBlocked) {
        return reply.status(403).send({ error: 'Cannot message this user' })
      }

      const isUser1 = conversation.user1Id === userId

      // Create message and update conversation
      const [message] = await prisma.$transaction([
        prisma.directMessage.create({
          data: {
            conversationId,
            senderId: userId,
            content,
            type,
          },
          include: {
            sender: {
              select: { id: true, username: true, avatar: true },
            },
          },
        }),
        prisma.conversation.update({
          where: { id: conversationId },
          data: {
            lastMessageAt: new Date(),
            lastMessagePreview: content.slice(0, 100),
            [isUser1 ? 'user2Unread' : 'user1Unread']: { increment: 1 },
            // Restore conversation for partner if they deleted it
            [isUser1 ? 'user2DeletedAt' : 'user1DeletedAt']: null,
          },
        }),
      ])

      return reply.status(201).send({ message })
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: error.errors })
      }
      console.error('Send message error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Delete a conversation (soft delete for user)
  fastify.delete('/conversations/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { id: conversationId } = request.params as { id: string }

      const conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          OR: [{ user1Id: userId }, { user2Id: userId }],
        },
      })

      if (!conversation) {
        return reply.status(404).send({ error: 'Conversation not found' })
      }

      const isUser1 = conversation.user1Id === userId

      await prisma.conversation.update({
        where: { id: conversationId },
        data: isUser1 
          ? { user1DeletedAt: new Date() }
          : { user2DeletedAt: new Date() },
      })

      return reply.send({ message: 'Conversation deleted' })
    } catch (error) {
      console.error('Delete conversation error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Archive/unarchive conversation
  fastify.patch('/conversations/:id/archive', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { id: conversationId } = request.params as { id: string }
      const { archived } = z.object({ archived: z.boolean() }).parse(request.body)

      const conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          OR: [{ user1Id: userId }, { user2Id: userId }],
        },
      })

      if (!conversation) {
        return reply.status(404).send({ error: 'Conversation not found' })
      }

      const isUser1 = conversation.user1Id === userId

      await prisma.conversation.update({
        where: { id: conversationId },
        data: isUser1 
          ? { user1Archived: archived }
          : { user2Archived: archived },
      })

      return reply.send({ archived })
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: error.errors })
      }
      console.error('Archive conversation error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Get total unread count
  fastify.get('/unread-count', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId

      const result = await prisma.conversation.aggregate({
        where: {
          OR: [
            { user1Id: userId, user1DeletedAt: null },
            { user2Id: userId, user2DeletedAt: null },
          ],
        },
        _sum: {
          user1Unread: true,
          user2Unread: true,
        },
      })

      // We need to calculate properly based on which user they are
      const conversations = await prisma.conversation.findMany({
        where: {
          OR: [
            { user1Id: userId, user1DeletedAt: null },
            { user2Id: userId, user2DeletedAt: null },
          ],
        },
        select: {
          user1Id: true,
          user1Unread: true,
          user2Unread: true,
        },
      })

      const totalUnread = conversations.reduce((sum, conv) => {
        return sum + (conv.user1Id === userId ? conv.user1Unread : conv.user2Unread)
      }, 0)

      return reply.send({ unreadCount: totalUnread })
    } catch (error) {
      console.error('Get unread count error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Mark conversation as read
  fastify.post('/conversations/:id/read', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { id: conversationId } = request.params as { id: string }

      const conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          OR: [{ user1Id: userId }, { user2Id: userId }],
        },
      })

      if (!conversation) {
        return reply.status(404).send({ error: 'Conversation not found' })
      }

      const isUser1 = conversation.user1Id === userId

      await prisma.$transaction([
        prisma.directMessage.updateMany({
          where: {
            conversationId,
            senderId: { not: userId },
            readAt: null,
          },
          data: { readAt: new Date() },
        }),
        prisma.conversation.update({
          where: { id: conversationId },
          data: isUser1 ? { user1Unread: 0 } : { user2Unread: 0 },
        }),
      ])

      return reply.send({ success: true })
    } catch (error) {
      console.error('Mark read error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })
}
