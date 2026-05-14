import { Socket } from 'socket.io'
import jwt from 'jsonwebtoken'
import { PrismaClient } from '@prisma/client'
import { config } from '../config/index.js'

const prisma = new PrismaClient()

export interface SocketJwtPayload {
  userId: string
  isGuest: boolean
  role: string
}

/**
 * Decode and verify the JWT token from socket handshake auth.
 * Returns the decoded payload or null if invalid / missing.
 * Does NOT disconnect the socket — callers decide how to handle null.
 */
export function decodeSocketToken(socket: Socket): SocketJwtPayload | null {
  const token = socket.handshake.auth?.token as string | undefined

  if (!token) return null

  try {
    const payload = jwt.verify(token, config.JWT_SECRET) as unknown as SocketJwtPayload
    return payload
  } catch {
    return null
  }
}

/**
 * Socket.IO middleware that:
 * - Decodes the JWT if present
 * - Attaches the payload to socket.data.auth
 * - Allows UNAUTHENTICATED connections (guests without a token) — set
 *   socket.data.auth to null in that case
 * - REJECTS connections with a bad (tampered) token
 */
export function socketJwtMiddleware(socket: Socket, next: (err?: Error) => void) {
  const token = socket.handshake.auth?.token as string | undefined

  if (!token) {
    // No token — allowed as anonymous / guest
    socket.data.auth = null
    return next()
  }

  try {
    const payload = jwt.verify(token, config.JWT_SECRET) as unknown as SocketJwtPayload
    socket.data.auth = payload
    next()
  } catch {
    next(new Error('UNAUTHORIZED: invalid token'))
  }
}

/**
 * Socket.IO middleware that REQUIRES a valid JWT.
 * Use on namespaces where guests are not allowed (e.g. /messaging, /social).
 */
export function requireSocketAuth(socket: Socket, next: (err?: Error) => void) {
  const token = socket.handshake.auth?.token as string | undefined

  if (!token) {
    return next(new Error('UNAUTHORIZED: token required'))
  }

  try {
    const payload = jwt.verify(token, config.JWT_SECRET) as unknown as SocketJwtPayload
    socket.data.auth = payload
    next()
  } catch {
    next(new Error('UNAUTHORIZED: invalid token'))
  }
}

/**
 * Verify that the socket's authenticated userId is not banned.
 * Returns true if the user is allowed, false otherwise.
 */
export async function assertNotBanned(userId: string): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { isBanned: true },
    })
    return !user?.isBanned
  } catch {
    return false
  }
}

/**
 * Verify conversation access — user must be one of the two participants.
 */
export async function assertConversationAccess(
  conversationId: string,
  userId: string
): Promise<boolean> {
  try {
    const conv = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        OR: [{ user1Id: userId }, { user2Id: userId }],
      },
      select: { id: true },
    })
    return !!conv
  } catch {
    return false
  }
}

/**
 * Verify that two users are not blocked from each other.
 */
export async function assertNotBlocked(
  userId: string,
  partnerId: string
): Promise<boolean> {
  try {
    const blocked = await prisma.blockedUser.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedUserId: partnerId },
          { blockerId: partnerId, blockedUserId: userId },
        ],
      },
      select: { id: true },
    })
    return !blocked
  } catch {
    return false
  }
}
