import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { getRedis } from '../../services/redis.js'
import { sanitizeMessage } from '../../utils/sanitize.js'

const prisma = new PrismaClient()

const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().min(1).max(50).default(20),
})

const searchSchema = z.object({
  q: z.string().min(1).max(100),
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
})

const discoverSchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  cursor: z.string().optional(),
  gender: z.enum(['male', 'female']).optional(),
  ageMin: z.coerce.number().int().min(13).max(120).optional(),
  ageMax: z.coerce.number().int().min(13).max(120).optional(),
  region: z.string().optional(),
  interest: z.string().trim().max(30).optional(),
  language: z.string().trim().max(30).optional(),
  onlineOnly: z.string().optional(),
  recentlyActive: z.string().optional(),
})

const userListSchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  cursor: z.string().optional(),
  q: z.string().trim().max(100).optional(),
  gender: z.enum(['male', 'female']).optional(),
  ageMin: z.coerce.number().int().min(13).max(120).optional(),
  ageMax: z.coerce.number().int().min(13).max(120).optional(),
  region: z.string().optional(),
  interest: z.string().trim().max(30).optional(),
  language: z.string().trim().max(30).optional(),
  onlineOnly: z.string().optional(),
  recentlyActive: z.string().optional(),
})

const profileUpdateSchema = z.object({
  bio: z.string().max(500).optional(),
  age: z.number().int().min(13).max(120).optional(),
  gender: z.enum(['male', 'female']).optional(),
  region: z.string().optional(),
  country: z.string().optional(),
  interests: z.array(z.string().max(30)).max(20).optional(),
  languages: z.array(z.string().max(30)).max(10).optional(),
  nickname: z.string().max(50).optional(),
})

const reportSchema = z.object({
  reason: z.string().min(1).max(100),
  description: z.string().max(1000).optional(),
  roomId: z.string().optional(),
})

// Helper: get online user IDs from Redis
async function getOnlineUserIds(): Promise<Set<string>> {
  try {
    const redis = getRedis()
    const usersMap = await redis.hgetall('online:users')
    return new Set(Object.keys(usersMap || {}))
  } catch {
    return new Set()
  }
}

// Helper: get friendship status between two users
async function getFriendshipStatus(userId: string, targetId: string) {
  const [friendship, sentRequest, receivedRequest] = await Promise.all([
    prisma.friendship.findFirst({
      where: {
        OR: [
          { user1Id: userId, user2Id: targetId },
          { user1Id: targetId, user2Id: userId },
        ],
      },
    }),
    prisma.friendRequest.findUnique({
      where: { senderId_receiverId: { senderId: userId, receiverId: targetId } },
    }),
    prisma.friendRequest.findUnique({
      where: { senderId_receiverId: { senderId: targetId, receiverId: userId } },
    }),
  ])

  if (friendship) return 'friends'
  if (sentRequest?.status === 'pending') return 'request_sent'
  if (receivedRequest?.status === 'pending') return 'request_received'
  return 'none'
}

function getOppositeGender(gender?: string | null): 'male' | 'female' | null {
  if (gender === 'male') return 'female'
  if (gender === 'female') return 'male'
  return null
}

function buildProfileFilter(filters: {
  gender?: 'male' | 'female'
  ageMin?: number
  ageMax?: number
  region?: string
  interest?: string
  language?: string
}) {
  const profile: Record<string, unknown> = {}

  if (filters.gender) profile.gender = filters.gender
  if (filters.region) profile.region = filters.region
  if (filters.ageMin || filters.ageMax) {
    profile.age = {
      ...(filters.ageMin ? { gte: filters.ageMin } : {}),
      ...(filters.ageMax ? { lte: filters.ageMax } : {}),
    }
  }
  if (filters.interest) profile.interests = { has: filters.interest }
  if (filters.language) profile.languages = { has: filters.language }

  return Object.keys(profile).length > 0 ? { is: profile } : undefined
}

export async function socialRoutes(fastify: FastifyInstance) {
  // All routes require authentication
  fastify.addHook('preHandler', fastify.authenticate)

  // ==========================================
  // USER DISCOVERY & SEARCH
  // ==========================================

  // Fetch users list
  fastify.get('/users', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const {
        limit,
        cursor,
        q,
        gender,
        ageMin,
        ageMax,
        region,
        interest,
        language,
        onlineOnly,
        recentlyActive,
      } = userListSchema.parse(request.query)

      const onlineIds = await getOnlineUserIds()
      const profileFilter = buildProfileFilter({ gender, ageMin, ageMax, region, interest, language })
      const lastSeenFilter = recentlyActive === 'true'
        ? { gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7) }
        : undefined

      const [blockedRelations, friendships] = await Promise.all([
        prisma.blockedUser.findMany({
          where: {
            OR: [{ blockerId: userId }, { blockedUserId: userId }],
          },
          select: { blockerId: true, blockedUserId: true },
        }),
        prisma.friendship.findMany({
          where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
          select: { user1Id: true, user2Id: true },
        }),
      ])

      const blockedIds = new Set(
        blockedRelations.flatMap((b) => [b.blockerId, b.blockedUserId]).filter((id) => id !== userId)
      )
      const friendIds = new Set(
        friendships.map((f) => (f.user1Id === userId ? f.user2Id : f.user1Id))
      )

      const users = await prisma.user.findMany({
        where: {
          id: blockedIds.size > 0 ? { not: userId, notIn: [...blockedIds] } : { not: userId },
          isGuest: false,
          isBanned: false,
          ...(lastSeenFilter ? { lastSeen: lastSeenFilter } : {}),
          ...(profileFilter ? { profile: profileFilter } : {}),
          ...(q
            ? {
                OR: [
                  { username: { contains: q, mode: 'insensitive' } },
                  { profile: { nickname: { contains: q, mode: 'insensitive' } } },
                ],
              }
            : {}),
        },
        include: { profile: true },
        orderBy: { lastSeen: 'desc' },
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      })

      const hasMore = users.length > limit
      const items = hasMore ? users.slice(0, -1) : users
      const filtered = onlineOnly === 'true' ? items.filter((u) => onlineIds.has(u.id)) : items

      const withStatus = await Promise.all(
        filtered.map(async (u) => ({
          id: u.id,
          username: u.username,
          avatar: u.avatar,
          lastSeen: u.lastSeen,
          isOnline: onlineIds.has(u.id),
          profile: u.profile,
          friendshipStatus: await getFriendshipStatus(userId, u.id),
          isFriend: friendIds.has(u.id),
        }))
      )

      return reply.send({
        users: withStatus,
        nextCursor: hasMore && onlineOnly !== 'true' ? items[items.length - 1]?.id : null,
      })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('Fetch users list error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Discover users (main home page feed)
  fastify.get('/users/discover', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const {
        limit,
        cursor,
        gender,
        ageMin,
        ageMax,
        region,
        interest,
        language,
        onlineOnly,
        recentlyActive,
      } = discoverSchema.parse(request.query)

      const onlineIds = await getOnlineUserIds()
      const profileFilter = buildProfileFilter({ gender, ageMin, ageMax, region, interest, language })
      const lastSeenFilter = recentlyActive === 'true'
        ? { gte: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7) }
        : undefined
      const currentUser = await prisma.user.findUnique({
        where: { id: userId },
        select: { profile: { select: { gender: true } } },
      })
      const preferredGender = gender ? null : getOppositeGender(currentUser?.profile?.gender)

      // Get blocked users (both directions)
      const blockedRelations = await prisma.blockedUser.findMany({
        where: {
          OR: [{ blockerId: userId }, { blockedUserId: userId }],
        },
        select: { blockerId: true, blockedUserId: true },
      })
      const blockedIds = new Set(
        blockedRelations.flatMap((b) => [b.blockerId, b.blockedUserId]).filter((id) => id !== userId)
      )

      // Get friend IDs
      const friendships = await prisma.friendship.findMany({
        where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
        select: { user1Id: true, user2Id: true },
      })
      const friendIds = new Set(
        friendships.map((f) => (f.user1Id === userId ? f.user2Id : f.user1Id))
      )

      const whereClause: any = {
        id: { not: userId },
        isGuest: false,
        isBanned: false,
        ...(lastSeenFilter ? { lastSeen: lastSeenFilter } : {}),
        ...(profileFilter ? { profile: profileFilter } : {}),
        ...(blockedIds.size > 0 && { id: { notIn: [...blockedIds], not: userId } }),
      }

      const users = await prisma.user.findMany({
        where: whereClause,
        include: {
          profile: true,
        },
        orderBy: { lastSeen: 'desc' },
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      })

      const hasMore = users.length > limit
      const items = hasMore ? users.slice(0, -1) : users

      // Filter online only if requested
      const filtered = onlineOnly === 'true'
        ? items.filter((u) => onlineIds.has(u.id))
        : items

      // Sort: online first, then opposite-gender recommendations, then friends, then recent activity
      const sorted = filtered.sort((a, b) => {
        const aOnline = onlineIds.has(a.id) ? 1 : 0
        const bOnline = onlineIds.has(b.id) ? 1 : 0
        if (aOnline !== bOnline) return bOnline - aOnline

        const aPreferred = preferredGender && a.profile?.gender === preferredGender ? 1 : 0
        const bPreferred = preferredGender && b.profile?.gender === preferredGender ? 1 : 0
        if (aPreferred !== bPreferred) return bPreferred - aPreferred

        const aFriend = friendIds.has(a.id) ? 1 : 0
        const bFriend = friendIds.has(b.id) ? 1 : 0
        if (aFriend !== bFriend) return bFriend - aFriend

        return new Date(b.lastSeen).getTime() - new Date(a.lastSeen).getTime()
      })

      // Get friendship statuses
      const withStatus = await Promise.all(
        sorted.map(async (u) => {
          const friendshipStatus = await getFriendshipStatus(userId, u.id)
          return {
            id: u.id,
            username: u.username,
            avatar: u.avatar,
            lastSeen: u.lastSeen,
            isOnline: onlineIds.has(u.id),
            profile: u.profile,
            friendshipStatus,
            isFriend: friendIds.has(u.id),
          }
        })
      )

      return reply.send({
        users: withStatus,
        nextCursor: hasMore && !onlineOnly ? items[items.length - 1]?.id : null,
      })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('Discover users error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Search users
  fastify.get('/users/search', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { q, limit, cursor } = searchSchema.parse(request.query)

      const onlineIds = await getOnlineUserIds()

      const users = await prisma.user.findMany({
        where: {
          id: { not: userId },
          isGuest: false,
          isBanned: false,
          OR: [
            { username: { contains: q, mode: 'insensitive' } },
            { profile: { nickname: { contains: q, mode: 'insensitive' } } },
          ],
        },
        include: { profile: true },
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
        orderBy: { lastSeen: 'desc' },
      })

      const hasMore = users.length > limit
      const items = hasMore ? users.slice(0, -1) : users

      // Save to search history
      await prisma.userSearchHistory.create({
        data: { userId, query: q },
      }).catch(() => {})

      const withStatus = await Promise.all(
        items.map(async (u) => {
          const friendshipStatus = await getFriendshipStatus(userId, u.id)
          return {
            id: u.id,
            username: u.username,
            avatar: u.avatar,
            lastSeen: u.lastSeen,
            isOnline: onlineIds.has(u.id),
            profile: u.profile,
            friendshipStatus,
          }
        })
      )

      return reply.send({
        users: withStatus,
        nextCursor: hasMore ? items[items.length - 1]?.id : null,
      })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('Search users error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Get recent searches
  fastify.get('/users/search/history', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId

      const history = await prisma.userSearchHistory.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        distinct: ['query'],
      })

      return reply.send({ history: history.map((h) => h.query) })
    } catch (error) {
      console.error('Search history error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Get user profile by ID
  fastify.get('/users/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const currentUserId = (request.user as { userId: string }).userId
      const { id: targetId } = request.params as { id: string }

      const onlineIds = await getOnlineUserIds()

      const user = await prisma.user.findUnique({
        where: { id: targetId },
        include: {
          profile: true,
          _count: {
            select: {
              friendshipsAsUser1: true,
              friendshipsAsUser2: true,
            },
          },
        },
      })

      if (!user || user.isGuest) {
        return reply.status(404).send({ error: 'User not found' })
      }

      // Check if blocked
      const blocked = await prisma.blockedUser.findFirst({
        where: {
          OR: [
            { blockerId: currentUserId, blockedUserId: targetId },
            { blockerId: targetId, blockedUserId: currentUserId },
          ],
        },
      })

      const friendshipStatus = await getFriendshipStatus(currentUserId, targetId)

      // Count mutual friends
      const currentFriends = await prisma.friendship.findMany({
        where: { OR: [{ user1Id: currentUserId }, { user2Id: currentUserId }] },
        select: { user1Id: true, user2Id: true },
      })
      const currentFriendIds = new Set(
        currentFriends.map((f) => (f.user1Id === currentUserId ? f.user2Id : f.user1Id))
      )

      const targetFriends = await prisma.friendship.findMany({
        where: { OR: [{ user1Id: targetId }, { user2Id: targetId }] },
        select: { user1Id: true, user2Id: true },
      })
      const targetFriendIds = new Set(
        targetFriends.map((f) => (f.user1Id === targetId ? f.user2Id : f.user1Id))
      )

      const mutualFriendCount = [...currentFriendIds].filter((id) => targetFriendIds.has(id)).length
      const totalFriends = user._count.friendshipsAsUser1 + user._count.friendshipsAsUser2

      return reply.send({
        user: {
          id: user.id,
          username: user.username,
          avatar: user.avatar,
          lastSeen: user.lastSeen,
          createdAt: user.createdAt,
          isOnline: onlineIds.has(user.id),
          profile: user.profile,
          friendshipStatus,
          isBlocked: blocked?.blockerId === currentUserId,
          isBlockedBy: blocked?.blockerId === targetId,
          stats: {
            totalFriends,
            mutualFriends: mutualFriendCount,
          },
        },
      })
    } catch (error) {
      console.error('Get user profile error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Update own profile
  fastify.put('/users/me/profile', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const data = profileUpdateSchema.parse(request.body)

      // Sanitize text fields to prevent XSS
      if (data.bio) {
        data.bio = sanitizeMessage(data.bio)
      }
      if (data.nickname) {
        data.nickname = sanitizeMessage(data.nickname)
      }

      const profile = await prisma.userProfile.upsert({
        where: { userId },
        update: { ...data, updatedAt: new Date() },
        create: { userId, ...data },
      })

      return reply.send({ profile })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('Update profile error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ==========================================
  // FRIEND SYSTEM
  // ==========================================

  // Get friends list
  fastify.get('/friends', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { cursor, limit } = paginationSchema.parse(request.query)

      const onlineIds = await getOnlineUserIds()

      const friendships = await prisma.friendship.findMany({
        where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
        include: {
          user1: { include: { profile: true } },
          user2: { include: { profile: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: limit + 1,
        ...(cursor && { cursor: { id: cursor }, skip: 1 }),
      })

      const hasMore = friendships.length > limit
      const items = hasMore ? friendships.slice(0, -1) : friendships

      const friends = items.map((f) => {
        const friend = f.user1Id === userId ? f.user2 : f.user1
        return {
          id: friend.id,
          username: friend.username,
          avatar: friend.avatar,
          lastSeen: friend.lastSeen,
          isOnline: onlineIds.has(friend.id),
          profile: friend.profile,
          friendsSince: f.createdAt,
          friendshipId: f.id,
        }
      }).sort((a, b) => (b.isOnline ? 1 : 0) - (a.isOnline ? 1 : 0))

      return reply.send({ friends, nextCursor: hasMore ? items[items.length - 1]?.id : null })
    } catch (error) {
      console.error('Get friends error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Get friend requests
  fastify.get('/friends/requests', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId

      const [received, sent] = await Promise.all([
        prisma.friendRequest.findMany({
          where: { receiverId: userId, status: 'pending' },
          include: {
            sender: { include: { profile: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.friendRequest.findMany({
          where: { senderId: userId, status: 'pending' },
          include: {
            receiver: { include: { profile: true } },
          },
          orderBy: { createdAt: 'desc' },
        }),
      ])

      const onlineIds = await getOnlineUserIds()

      const formatRequest = (req: any, userField: 'sender' | 'receiver') => ({
        id: req.id,
        user: {
          id: req[userField].id,
          username: req[userField].username,
          avatar: req[userField].avatar,
          isOnline: onlineIds.has(req[userField].id),
          profile: req[userField].profile,
        },
        createdAt: req.createdAt,
      })

      return reply.send({
        received: received.map((r) => formatRequest(r, 'sender')),
        sent: sent.map((r) => formatRequest(r, 'receiver')),
      })
    } catch (error) {
      console.error('Get friend requests error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Send friend request
  fastify.post('/friends/request/:targetId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { targetId } = request.params as { targetId: string }

      if (userId === targetId) return reply.status(400).send({ error: 'Cannot friend yourself' })

      // Check if target exists and not a guest
      const target = await prisma.user.findUnique({ where: { id: targetId } })
      if (!target || target.isGuest) return reply.status(404).send({ error: 'User not found' })

      // Check if blocked
      const blocked = await prisma.blockedUser.findFirst({
        where: {
          OR: [
            { blockerId: userId, blockedUserId: targetId },
            { blockerId: targetId, blockedUserId: userId },
          ],
        },
      })
      if (blocked) return reply.status(403).send({ error: 'Cannot send friend request' })

      // Check if already friends
      const alreadyFriends = await prisma.friendship.findFirst({
        where: {
          OR: [
            { user1Id: userId, user2Id: targetId },
            { user1Id: targetId, user2Id: userId },
          ],
        },
      })
      if (alreadyFriends) return reply.status(400).send({ error: 'Already friends' })

      // Check if there's a pending request from the target (auto-accept)
      const incomingRequest = await prisma.friendRequest.findUnique({
        where: { senderId_receiverId: { senderId: targetId, receiverId: userId } },
      })

      if (incomingRequest?.status === 'pending') {
        // Auto-accept
        await prisma.$transaction([
          prisma.friendRequest.update({
            where: { id: incomingRequest.id },
            data: { status: 'accepted' },
          }),
          prisma.friendship.create({
            data: {
              user1Id: userId < targetId ? userId : targetId,
              user2Id: userId < targetId ? targetId : userId,
            },
          }),
        ])
        return reply.send({ status: 'accepted', message: 'Friend request auto-accepted' })
      }

      // Create new request (upsert to handle rejected state)
      const req = await prisma.friendRequest.upsert({
        where: { senderId_receiverId: { senderId: userId, receiverId: targetId } },
        update: { status: 'pending', updatedAt: new Date() },
        create: { senderId: userId, receiverId: targetId },
      })

      return reply.status(201).send({ request: req, status: 'sent' })
    } catch (error) {
      console.error('Send friend request error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Accept friend request
  fastify.post('/friends/request/:requestId/accept', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { requestId } = request.params as { requestId: string }

      const friendRequest = await prisma.friendRequest.findFirst({
        where: { id: requestId, receiverId: userId, status: 'pending' },
      })

      if (!friendRequest) return reply.status(404).send({ error: 'Friend request not found' })

      await prisma.$transaction([
        prisma.friendRequest.update({
          where: { id: requestId },
          data: { status: 'accepted' },
        }),
        prisma.friendship.create({
          data: {
            user1Id: userId < friendRequest.senderId ? userId : friendRequest.senderId,
            user2Id: userId < friendRequest.senderId ? friendRequest.senderId : userId,
          },
        }),
      ])

      return reply.send({ success: true })
    } catch (error) {
      console.error('Accept friend request error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Reject friend request
  fastify.post('/friends/request/:requestId/reject', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { requestId } = request.params as { requestId: string }

      const friendRequest = await prisma.friendRequest.findFirst({
        where: { id: requestId, receiverId: userId, status: 'pending' },
      })

      if (!friendRequest) return reply.status(404).send({ error: 'Friend request not found' })

      await prisma.friendRequest.update({
        where: { id: requestId },
        data: { status: 'rejected' },
      })

      return reply.send({ success: true })
    } catch (error) {
      console.error('Reject friend request error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Remove friend
  fastify.delete('/friends/:targetId', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { targetId } = request.params as { targetId: string }

      await prisma.friendship.deleteMany({
        where: {
          OR: [
            { user1Id: userId, user2Id: targetId },
            { user1Id: targetId, user2Id: userId },
          ],
        },
      })

      return reply.send({ success: true })
    } catch (error) {
      console.error('Remove friend error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ==========================================
  // BLOCK SYSTEM
  // ==========================================

  // Block a user
  fastify.post('/users/:targetId/block', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { targetId } = request.params as { targetId: string }

      if (userId === targetId) return reply.status(400).send({ error: 'Cannot block yourself' })

      await prisma.$transaction([
        prisma.blockedUser.upsert({
          where: { blockerId_blockedUserId: { blockerId: userId, blockedUserId: targetId } },
          update: {},
          create: { blockerId: userId, blockedUserId: targetId },
        }),
        // Remove friendship if exists
        prisma.friendship.deleteMany({
          where: {
            OR: [
              { user1Id: userId, user2Id: targetId },
              { user1Id: targetId, user2Id: userId },
            ],
          },
        }),
        // Remove any pending friend requests
        prisma.friendRequest.deleteMany({
          where: {
            OR: [
              { senderId: userId, receiverId: targetId },
              { senderId: targetId, receiverId: userId },
            ],
          },
        }),
      ])

      return reply.send({ success: true })
    } catch (error) {
      console.error('Block user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Unblock a user
  fastify.delete('/users/:targetId/block', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { targetId } = request.params as { targetId: string }

      await prisma.blockedUser.deleteMany({
        where: { blockerId: userId, blockedUserId: targetId },
      })

      return reply.send({ success: true })
    } catch (error) {
      console.error('Unblock user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Get blocked users list
  fastify.get('/users/blocked', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId

      const blocked = await prisma.blockedUser.findMany({
        where: { blockerId: userId },
        include: {
          blockedUser: { include: { profile: true } },
        },
        orderBy: { createdAt: 'desc' },
      })

      return reply.send({
        blocked: blocked.map((b) => ({
          id: b.blockedUser.id,
          username: b.blockedUser.username,
          avatar: b.blockedUser.avatar,
          profile: b.blockedUser.profile,
          blockedAt: b.createdAt,
        })),
      })
    } catch (error) {
      console.error('Get blocked users error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ==========================================
  // REPORT SYSTEM
  // ==========================================

  // Report a user
  fastify.post('/users/:targetId/report', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId
      const { targetId } = request.params as { targetId: string }
      let { reason, description, roomId } = reportSchema.parse(request.body)

      if (userId === targetId) return reply.status(400).send({ error: 'Cannot report yourself' })

      // Sanitize text fields to prevent XSS
      reason = sanitizeMessage(reason)
      if (description) {
        description = sanitizeMessage(description)
      }

      const report = await prisma.report.create({
        data: {
          reporterId: userId,
          reportedUserId: targetId,
          reason,
          description,
          roomId,
        },
      })

      return reply.status(201).send({ report })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('Report user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ==========================================
  // ONLINE PRESENCE
  // ==========================================

  // Check if specific users are online
  fastify.post('/users/online-status', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { userIds } = z.object({ userIds: z.array(z.string()).max(100) }).parse(request.body)
      const onlineIds = await getOnlineUserIds()

      const statuses: Record<string, boolean> = {}
      userIds.forEach((id) => { statuses[id] = onlineIds.has(id) })

      return reply.send({ statuses })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })
}
