import { FastifyRequest, FastifyReply } from 'fastify'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

export type AllowedRole = 'ROLE_USER' | 'ROLE_ADMIN' | 'ROLE_SUPER_ADMIN' | 'ROLE_GUEST'

/**
 * requireRole — factory that returns a Fastify preHandler guarding by role.
 * 
 * Usage:
 *   fastify.get('/admin/...', { preHandler: [fastify.authenticate, requireRole('ROLE_ADMIN', 'ROLE_SUPER_ADMIN')] }, handler)
 */
export function requireRole(...roles: AllowedRole[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const jwtUser = request.user as { userId: string; isGuest: boolean; role: string }

      if (!jwtUser?.userId) {
        return reply.status(401).send({ error: 'Unauthorized' })
      }

      // Verify role from DB — never trust JWT payload alone for role checks
      const user = await prisma.user.findUnique({
        where: { id: jwtUser.userId },
        select: { id: true, role: true, isBanned: true },
      })

      if (!user) {
        return reply.status(401).send({ error: 'User not found' })
      }

      if (user.isBanned) {
        return reply.status(403).send({ error: 'Account banned' })
      }

      if (!roles.includes(user.role as AllowedRole)) {
        return reply.status(403).send({
          error: 'Forbidden',
          message: `Required role: ${roles.join(' or ')}`,
        })
      }

      // Attach resolved role to request for downstream use
      ;(request as any).resolvedRole = user.role
    } catch (err) {
      console.error('[RBAC] Role check error:', err)
      return reply.status(500).send({ error: 'Authorization check failed' })
    }
  }
}

/**
 * requireNotGuest — shorthand to block guest users from an endpoint.
 */
export async function requireNotGuest(request: FastifyRequest, reply: FastifyReply) {
  const jwtUser = request.user as { userId: string; isGuest: boolean }
  if (jwtUser?.isGuest) {
    return reply.status(403).send({ error: 'Guests cannot access this resource' })
  }
}

/**
 * Socket RBAC — call inside socket.on('connection') after JWT decode.
 * Returns the DB user or null if unauthorized.
 */
export async function verifySocketRole(
  userId: string,
  allowedRoles: AllowedRole[]
): Promise<{ id: string; role: string; isBanned: boolean } | null> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isBanned: true },
    })

    if (!user || user.isBanned) return null
    if (!allowedRoles.includes(user.role as AllowedRole)) return null

    return user
  } catch {
    return null
  }
}
