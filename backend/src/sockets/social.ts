import { Server, Socket } from 'socket.io'
import { PrismaClient } from '@prisma/client'
import { onlineUsers } from '../services/redis.js'
import { requireSocketAuth, assertNotBanned } from '../middleware/socket-auth.js'

const prisma = new PrismaClient()

export function setupSocialSocket(io: Server) {
  const socialNamespace = io.of('/social')

  // ── Auth middleware: only registered users, no guests ──────────────────
  socialNamespace.use(requireSocketAuth)

  socialNamespace.on('connection', async (socket: Socket) => {
    const auth = socket.data.auth as { userId: string; isGuest: boolean; role: string }
    const userId = auth.userId

    // Guests cannot use the social namespace
    if (auth.isGuest) {
      socket.emit('error', { message: 'Guests cannot access social features' })
      socket.disconnect()
      return
    }

    // Verify not banned
    const allowed = await assertNotBanned(userId)
    if (!allowed) {
      socket.emit('error', { message: 'Account banned' })
      socket.disconnect()
      return
    }

    console.log(`[Social] User ${userId} connected`)

    // Store in Redis as online and join personal room
    await onlineUsers.setOnline(userId, socket.id)
    socket.join(`user:${userId}`)

    // Broadcast online status to friends
    await broadcastPresenceToFriends(userId, true, socialNamespace)

    // Broadcast online count to all
    const count = await onlineUsers.count()
    io.emit('onlineCount', count)

    // ── Friend request events ────────────────────────────────────────────

    socket.on('send_friend_request', async (data: { targetId: string; requestId: string }) => {
      try {
        if (!data.targetId || !data.requestId) return

        const sender = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, username: true, avatar: true, lastSeen: true, profile: true },
        })

        socialNamespace.to(`user:${data.targetId}`).emit('friend_request_received', {
          requestId: data.requestId,
          sender,
        })
      } catch (error) {
        console.error('[Social] Send friend request socket error:', error)
      }
    })

    socket.on('accept_friend_request', async (data: { senderId: string; requestId: string }) => {
      try {
        if (!data.senderId || !data.requestId) return

        const accepter = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, username: true, avatar: true, lastSeen: true },
        })

        socialNamespace.to(`user:${data.senderId}`).emit('friend_request_accepted', {
          requestId: data.requestId,
          accepter,
        })
      } catch (error) {
        console.error('[Social] Accept friend request socket error:', error)
      }
    })

    socket.on('reject_friend_request', async (data: { senderId: string; requestId: string }) => {
      try {
        if (!data.senderId || !data.requestId) return

        socialNamespace.to(`user:${data.senderId}`).emit('friend_request_rejected', {
          requestId: data.requestId,
          rejectorId: userId,
        })
      } catch (error) {
        console.error('[Social] Reject friend request socket error:', error)
      }
    })

    socket.on('remove_friend', async (data: { targetId: string }) => {
      try {
        if (!data.targetId) return

        socialNamespace.to(`user:${data.targetId}`).emit('friend_removed', {
          byUserId: userId,
        })
      } catch (error) {
        console.error('[Social] Remove friend socket error:', error)
      }
    })

    // ── Block events ─────────────────────────────────────────────────────

    socket.on('block_user', async (data: { targetId: string }) => {
      try {
        if (!data.targetId) return
        socialNamespace.to(`user:${data.targetId}`).emit('blocked_by', { byUserId: userId })
      } catch (error) {
        console.error('[Social] Block user socket error:', error)
      }
    })

    socket.on('unblock_user', async (data: { targetId: string }) => {
      try {
        if (!data.targetId) return
        socialNamespace.to(`user:${data.targetId}`).emit('unblocked_by', { byUserId: userId })
      } catch (error) {
        console.error('[Social] Unblock user socket error:', error)
      }
    })

    // ── Disconnect ────────────────────────────────────────────────────────

    socket.on('disconnect', async () => {
      console.log(`[Social] User ${userId} disconnected`)

      await onlineUsers.setOffline(userId, socket.id)
      await broadcastPresenceToFriends(userId, false, socialNamespace)

      const count = await onlineUsers.count()
      io.emit('onlineCount', count)
    })
  })

  return socialNamespace
}

// Helper: broadcast presence updates to all friends
async function broadcastPresenceToFriends(
  userId: string,
  isOnline: boolean,
  namespace: any
) {
  try {
    const friendships = await prisma.friendship.findMany({
      where: { OR: [{ user1Id: userId }, { user2Id: userId }] },
      select: { user1Id: true, user2Id: true },
    })

    const friendIds = friendships.map((f) =>
      f.user1Id === userId ? f.user2Id : f.user1Id
    )

    friendIds.forEach((friendId) => {
      namespace.to(`user:${friendId}`).emit('friend_presence', {
        userId,
        isOnline,
        lastSeen: new Date(),
      })
    })
  } catch (error) {
    console.error('[Social] Broadcast presence error:', error)
  }
}
