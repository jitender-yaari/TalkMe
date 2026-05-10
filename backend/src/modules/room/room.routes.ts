import type { FastifyInstance } from 'fastify'
import { PrismaClient } from '@prisma/client'
import { roomPresence } from '../../services/redis.js'

const prisma = new PrismaClient()

export async function roomRoutes(fastify: FastifyInstance) {
  // GET /api/room/:name — get room info + recent messages
  fastify.get<{ Params: { name: string } }>('/:name', async (request, reply) => {
    const { name } = request.params

    try {
      const room = await prisma.room.findUnique({ where: { name } })
      if (!room) {
        // Return empty shell — room is created on first socket join
        return reply.send({
          room: null,
          members: [],
          recentMessages: [],
        })
      }

      const [members, recentMessages] = await Promise.all([
        roomPresence.getMembers(room.id),
        prisma.roomMessage.findMany({
          where: { roomId: room.id, type: { in: ['text'] } },
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: {
            user: {
              select: { id: true, username: true, avatar: true },
            },
          },
        }),
      ])

      return reply.send({
        room: {
          id: room.id,
          name: room.name,
          description: room.description,
        },
        members,
        recentMessages: recentMessages.reverse(),
      })
    } catch (err) {
      fastify.log.error(err)
      return reply.status(500).send({ error: 'Failed to fetch room data' })
    }
  })

  // GET /api/room/:name/history?cursor=&limit= — paginated message history
  fastify.get<{
    Params: { name: string }
    Querystring: { cursor?: string; limit?: string }
  }>('/:name/history', async (request, reply) => {
    const { name } = request.params
    const { cursor, limit = '30' } = request.query
    const take = Math.min(parseInt(limit, 10) || 30, 100)

    try {
      const room = await prisma.room.findUnique({ where: { name } })
      if (!room) return reply.send({ messages: [], nextCursor: null })

      const messages = await prisma.roomMessage.findMany({
        where: {
          roomId: room.id,
          type: 'text',
          ...(cursor ? { createdAt: { lt: new Date(cursor) } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: take + 1,
        include: {
          user: { select: { id: true, username: true, avatar: true } },
        },
      })

      const hasMore = messages.length > take
      const items = hasMore ? messages.slice(0, take) : messages

      return reply.send({
        messages: items.reverse(),
        nextCursor: hasMore ? items[0].createdAt.toISOString() : null,
      })
    } catch (err) {
      fastify.log.error(err)
      return reply.status(500).send({ error: 'Failed to fetch history' })
    }
  })
}
