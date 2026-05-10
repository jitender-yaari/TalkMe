import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { requireRole } from '../../middleware/rbac.js'
import { logAudit } from '../../services/audit.js'
import { onlineUsers } from '../../services/redis.js'

const prisma = new PrismaClient()

const paginationSchema = z.object({
  page: z.coerce.number().min(1).default(1),
  limit: z.coerce.number().min(1).max(100).default(20),
  search: z.string().optional(),
})

const banSchema = z.object({
  reason: z.string().min(1).max(500),
})

const reportActionSchema = z.object({
  action: z.enum(['resolve', 'dismiss', 'review']),
})

const roleUpdateSchema = z.object({
  role: z.enum(['ROLE_USER', 'ROLE_ADMIN', 'ROLE_SUPER_ADMIN']),
})

export async function adminRoutes(fastify: FastifyInstance) {
  // All admin routes require authentication + ADMIN or SUPER_ADMIN role
  fastify.addHook('preHandler', fastify.authenticate)
  fastify.addHook('preHandler', requireRole('ROLE_ADMIN', 'ROLE_SUPER_ADMIN'))

  // ==========================================
  // DASHBOARD STATS
  // ==========================================

  fastify.get('/stats', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const [
        totalUsers,
        bannedUsers,
        totalGuests,
        pendingReports,
        totalReports,
        totalConversations,
        totalMessages,
        onlineCount,
        recentSignups,
      ] = await Promise.all([
        prisma.user.count({ where: { isGuest: false } }),
        prisma.user.count({ where: { isBanned: true } }),
        prisma.user.count({ where: { isGuest: true } }),
        prisma.report.count({ where: { status: 'pending' } }),
        prisma.report.count(),
        prisma.conversation.count(),
        prisma.directMessage.count(),
        onlineUsers.count(),
        prisma.user.count({
          where: {
            isGuest: false,
            createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
          },
        }),
      ])

      return reply.send({
        stats: {
          totalUsers,
          bannedUsers,
          totalGuests,
          pendingReports,
          totalReports,
          totalConversations,
          totalMessages,
          onlineNow: onlineCount,
          newUsersLast24h: recentSignups,
        },
      })
    } catch (error) {
      console.error('[Admin] Stats error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ==========================================
  // USER MANAGEMENT
  // ==========================================

  fastify.get('/users', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { page, limit, search } = paginationSchema.parse(request.query)
      const skip = (page - 1) * limit

      const where: any = { isGuest: false }
      if (search) {
        where.OR = [
          { username: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ]
      }

      const [users, total] = await Promise.all([
        prisma.user.findMany({
          where,
          select: {
            id: true,
            username: true,
            email: true,
            role: true,
            isBanned: true,
            banReason: true,
            isGuest: true,
            createdAt: true,
            lastSeen: true,
            _count: {
              select: {
                reportedBy: true,
                reports: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        prisma.user.count({ where }),
      ])

      const onlineIds = await onlineUsers['getAll'] ? new Set() : new Set<string>()
      // Get online status from Redis
      const usersWithOnline = await Promise.all(
        users.map(async (u) => ({
          ...u,
          isOnline: await onlineUsers.isOnline(u.id),
        }))
      )

      return reply.send({
        users: usersWithOnline,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('[Admin] List users error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  fastify.get('/users/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { id } = request.params as { id: string }

      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          isBanned: true,
          banReason: true,
          bannedAt: true,
          bannedBy: true,
          isGuest: true,
          createdAt: true,
          lastSeen: true,
          profile: true,
          preferences: true,
          _count: {
            select: {
              reportedBy: true,
              reports: true,
              friendshipsAsUser1: true,
              friendshipsAsUser2: true,
            },
          },
          loginHistory: {
            orderBy: { createdAt: 'desc' },
            take: 10,
            select: {
              id: true,
              success: true,
              failReason: true,
              userAgent: true,
              createdAt: true,
            },
          },
        },
      })

      if (!user) return reply.status(404).send({ error: 'User not found' })

      return reply.send({
        user: {
          ...user,
          isOnline: await onlineUsers.isOnline(id),
        },
      })
    } catch (error) {
      console.error('[Admin] Get user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Ban a user
  fastify.post('/users/:id/ban', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const actorId = (request.user as { userId: string }).userId
      const { id } = request.params as { id: string }
      const { reason } = banSchema.parse(request.body)

      // Cannot ban super-admin
      const target = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true, isBanned: true },
      })
      if (!target) return reply.status(404).send({ error: 'User not found' })
      if (target.role === 'ROLE_SUPER_ADMIN') {
        return reply.status(403).send({ error: 'Cannot ban a super admin' })
      }
      if (target.isBanned) return reply.status(400).send({ error: 'User already banned' })

      await prisma.user.update({
        where: { id },
        data: {
          isBanned: true,
          banReason: reason,
          bannedAt: new Date(),
          bannedBy: actorId,
          // Revoke all refresh tokens
          refreshTokens: { deleteMany: {} },
        },
      })

      await logAudit({
        actorId,
        targetId: id,
        action: 'ban_user',
        entityType: 'user',
        entityId: id,
        metadata: { reason },
      })

      return reply.send({ success: true, message: 'User banned' })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('[Admin] Ban user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Unban a user
  fastify.post('/users/:id/unban', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const actorId = (request.user as { userId: string }).userId
      const { id } = request.params as { id: string }

      const target = await prisma.user.findUnique({
        where: { id },
        select: { id: true, isBanned: true },
      })
      if (!target) return reply.status(404).send({ error: 'User not found' })
      if (!target.isBanned) return reply.status(400).send({ error: 'User is not banned' })

      await prisma.user.update({
        where: { id },
        data: {
          isBanned: false,
          banReason: null,
          bannedAt: null,
          bannedBy: null,
        },
      })

      await logAudit({
        actorId,
        targetId: id,
        action: 'unban_user',
        entityType: 'user',
        entityId: id,
      })

      return reply.send({ success: true, message: 'User unbanned' })
    } catch (error) {
      console.error('[Admin] Unban user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ==========================================
  // REPORT MANAGEMENT
  // ==========================================

  fastify.get('/reports', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { page, limit, search } = paginationSchema.parse(request.query)
      const statusFilter = (request.query as any).status as string | undefined
      const skip = (page - 1) * limit

      const where: any = {}
      if (statusFilter) where.status = statusFilter

      const [reports, total] = await Promise.all([
        prisma.report.findMany({
          where,
          include: {
            reporter: {
              select: { id: true, username: true, avatar: true },
            },
            reportedUser: {
              select: { id: true, username: true, avatar: true, isBanned: true },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        prisma.report.count({ where }),
      ])

      return reply.send({
        reports,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('[Admin] List reports error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  fastify.post('/reports/:id/action', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const actorId = (request.user as { userId: string }).userId
      const { id } = request.params as { id: string }
      const { action } = reportActionSchema.parse(request.body)

      const report = await prisma.report.findUnique({ where: { id } })
      if (!report) return reply.status(404).send({ error: 'Report not found' })

      const statusMap = {
        resolve: 'resolved',
        dismiss: 'dismissed',
        review: 'reviewed',
      }

      await prisma.report.update({
        where: { id },
        data: {
          status: statusMap[action],
          reviewedAt: new Date(),
          reviewedBy: actorId,
        },
      })

      await logAudit({
        actorId,
        targetId: report.reportedUserId,
        action: action === 'resolve' ? 'resolve_report' : action === 'dismiss' ? 'dismiss_report' : 'review_report',
        entityType: 'report',
        entityId: id,
        metadata: { action },
      })

      return reply.send({ success: true, status: statusMap[action] })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('[Admin] Report action error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })
}

// ==========================================
// SUPER ADMIN ONLY ROUTES
// ==========================================

export async function superAdminRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.authenticate)
  fastify.addHook('preHandler', requireRole('ROLE_SUPER_ADMIN'))

  // Change user role (SUPER_ADMIN only)
  fastify.patch('/users/:id/role', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const actorId = (request.user as { userId: string }).userId
      const { id } = request.params as { id: string }
      const { role } = roleUpdateSchema.parse(request.body)

      if (id === actorId) {
        return reply.status(400).send({ error: 'Cannot change your own role' })
      }

      const target = await prisma.user.findUnique({
        where: { id },
        select: { id: true, role: true, username: true },
      })
      if (!target) return reply.status(404).send({ error: 'User not found' })

      const previousRole = target.role

      await prisma.user.update({
        where: { id },
        data: { role },
      })

      await logAudit({
        actorId,
        targetId: id,
        action: 'change_role',
        entityType: 'user',
        entityId: id,
        metadata: { previousRole, newRole: role, username: target.username },
      })

      return reply.send({ success: true, role })
    } catch (error) {
      if (error instanceof z.ZodError) return reply.status(400).send({ error: error.errors })
      console.error('[SuperAdmin] Change role error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Audit log (SUPER_ADMIN only)
  fastify.get('/audit-log', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { page, limit } = paginationSchema.parse(request.query)
      const skip = (page - 1) * limit

      const [logs, total] = await Promise.all([
        prisma.auditLog.findMany({
          include: {
            actor: { select: { id: true, username: true, role: true } },
            target: { select: { id: true, username: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        prisma.auditLog.count(),
      ])

      return reply.send({
        logs,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      })
    } catch (error) {
      console.error('[SuperAdmin] Audit log error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Login history (SUPER_ADMIN only)
  fastify.get('/login-history', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { page, limit } = paginationSchema.parse(request.query)
      const skip = (page - 1) * limit

      const [history, total] = await Promise.all([
        prisma.loginHistory.findMany({
          include: {
            user: { select: { id: true, username: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
        prisma.loginHistory.count(),
      ])

      return reply.send({
        history,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit),
        },
      })
    } catch (error) {
      console.error('[SuperAdmin] Login history error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // All admin users list (SUPER_ADMIN only)
  fastify.get('/admins', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const admins = await prisma.user.findMany({
        where: {
          role: { in: ['ROLE_ADMIN', 'ROLE_SUPER_ADMIN'] },
        },
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          createdAt: true,
          lastSeen: true,
        },
        orderBy: { role: 'asc' },
      })

      return reply.send({ admins })
    } catch (error) {
      console.error('[SuperAdmin] List admins error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // Platform analytics (SUPER_ADMIN only)
  fastify.get('/analytics', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const now = new Date()
      const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
      const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

      const [
        newUsers7d,
        newUsers30d,
        activeUsers7d,
        messages7d,
        reports7d,
        topReportedUsers,
      ] = await Promise.all([
        prisma.user.count({ where: { isGuest: false, createdAt: { gte: last7Days } } }),
        prisma.user.count({ where: { isGuest: false, createdAt: { gte: last30Days } } }),
        prisma.user.count({ where: { isGuest: false, lastSeen: { gte: last7Days } } }),
        prisma.directMessage.count({ where: { createdAt: { gte: last7Days } } }),
        prisma.report.count({ where: { createdAt: { gte: last7Days } } }),
        prisma.report.groupBy({
          by: ['reportedUserId'],
          _count: { reportedUserId: true },
          orderBy: { _count: { reportedUserId: 'desc' } },
          take: 10,
        }),
      ])

      return reply.send({
        analytics: {
          newUsers7d,
          newUsers30d,
          activeUsers7d,
          messages7d,
          reports7d,
          topReportedUsers,
        },
      })
    } catch (error) {
      console.error('[SuperAdmin] Analytics error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })
}
