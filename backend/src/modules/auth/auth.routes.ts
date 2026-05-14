import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import bcrypt from 'bcrypt'
import { z } from 'zod'
import { PrismaClient } from '@prisma/client'
import { nanoid } from 'nanoid'
import { getRedis } from '../../services/redis.js'
import { logAudit, logLoginAttempt } from '../../services/audit.js'
import { config } from '../../config/index.js'

const prisma = new PrismaClient()

// ==========================================
// VALIDATION SCHEMAS
// ==========================================

const signupSchema = z.object({
  username: z
    .string()
    .min(3, 'Username must be at least 3 characters')
    .max(20, 'Username must be at most 20 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
  email: z.string().email('Invalid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
})

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
})

// ==========================================
// BRUTE-FORCE HELPERS (Redis-backed)
// ==========================================

const LOCK_KEY = (email: string) => `brute:${email}`

async function checkBruteForce(email: string): Promise<{ locked: boolean; attempts: number }> {
  try {
    const redis = getRedis()
    const attempts = parseInt((await redis.get(LOCK_KEY(email))) || '0', 10)
    return { locked: attempts >= config.LOGIN_MAX_ATTEMPTS, attempts }
  } catch {
    return { locked: false, attempts: 0 }
  }
}

async function recordFailedAttempt(email: string): Promise<void> {
  try {
    const redis = getRedis()
    const key = LOCK_KEY(email)
    await redis.incr(key)
    await redis.expire(key, config.LOGIN_LOCK_WINDOW_SECONDS)
  } catch {
    // Non-fatal
  }
}

async function clearBruteForce(email: string): Promise<void> {
  try {
    const redis = getRedis()
    await redis.del(LOCK_KEY(email))
  } catch {
    // Non-fatal
  }
}

// ==========================================
// AUTH ROUTES
// ==========================================

export async function authRoutes(fastify: FastifyInstance) {

  // ─── Sign up ────────────────────────────────────────────────────────────
  fastify.post('/signup', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = signupSchema.parse(request.body)

      // Check if user exists
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { email: body.email },
            { username: body.username },
          ],
        },
      })

      if (existingUser) {
        return reply.status(400).send({
          error: existingUser.email === body.email
            ? 'Email already in use'
            : 'Username already taken',
        })
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(body.password, 12)

      // Create user with default ROLE_USER
      const user = await prisma.user.create({
        data: {
          username: body.username,
          email: body.email,
          password: hashedPassword,
          isGuest: false,
          role: 'ROLE_USER',
          preferences: {
            create: {},
          },
        },
        select: {
          id: true,
          username: true,
          email: true,
          role: true,
          isGuest: true,
          createdAt: true,
        },
      })

      // Generate tokens
      const accessToken = fastify.jwt.sign(
        { userId: user.id, isGuest: false, role: user.role },
        { expiresIn: '15m' }
      )

      const refreshToken = nanoid(64)

      await prisma.refreshToken.create({
        data: {
          token: refreshToken,
          userId: user.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      })

      reply.setCookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 7 * 24 * 60 * 60,
      })

      // Audit
      await logLoginAttempt({
        userId: user.id,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
        success: true,
      })

      return reply.status(201).send({ user, accessToken })
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: error.errors })
      }
      console.error('Signup error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ─── Login ──────────────────────────────────────────────────────────────
  fastify.post('/login', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const body = loginSchema.parse(request.body)

      // Brute-force check
      const bf = await checkBruteForce(body.email)
      if (bf.locked) {
        return reply.status(429).send({
          error: 'Account temporarily locked due to too many failed attempts. Try again later.',
        })
      }

      // Find user
      const user = await prisma.user.findUnique({
        where: { email: body.email },
        select: {
          id: true,
          username: true,
          email: true,
          password: true,
          role: true,
          isGuest: true,
          isBanned: true,
          banReason: true,
          createdAt: true,
        },
      })

      if (!user || !user.password) {
        await recordFailedAttempt(body.email)
        return reply.status(401).send({ error: 'Invalid credentials' })
      }

      if (user.isBanned) {
        await logLoginAttempt({
          userId: user.id,
          ip: request.ip,
          userAgent: request.headers['user-agent'],
          success: false,
          failReason: 'banned',
        })
        return reply.status(403).send({
          error: 'Account banned',
          reason: user.banReason,
        })
      }

      // Verify password
      const isValid = await bcrypt.compare(body.password, user.password)
      if (!isValid) {
        await recordFailedAttempt(body.email)
        await logLoginAttempt({
          userId: user.id,
          ip: request.ip,
          userAgent: request.headers['user-agent'],
          success: false,
          failReason: 'bad_password',
        })
        return reply.status(401).send({ error: 'Invalid credentials' })
      }

      // Clear brute-force counter
      await clearBruteForce(body.email)

      // Update last seen
      await prisma.user.update({
        where: { id: user.id },
        data: { lastSeen: new Date() },
      })

      // Generate tokens — include role in JWT
      const accessToken = fastify.jwt.sign(
        { userId: user.id, isGuest: false, role: user.role },
        { expiresIn: '15m' }
      )

      const refreshToken = nanoid(64)

      await prisma.refreshToken.create({
        data: {
          token: refreshToken,
          userId: user.id,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      })

      reply.setCookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 7 * 24 * 60 * 60,
      })

      // Audit
      await logLoginAttempt({
        userId: user.id,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
        success: true,
      })

      const { password: _, ...userWithoutPassword } = user
      return reply.send({ user: userWithoutPassword, accessToken })
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: error.errors })
      }
      console.error('Login error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ─── Refresh token ──────────────────────────────────────────────────────
  fastify.post('/refresh', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const refreshToken = request.cookies.refreshToken

      if (!refreshToken) {
        return reply.status(401).send({ error: 'No refresh token' })
      }

      const storedToken = await prisma.refreshToken.findUnique({
        where: { token: refreshToken },
        include: { user: { select: { id: true, role: true, isBanned: true } } },
      })

      if (!storedToken || storedToken.expiresAt < new Date()) {
        return reply.status(401).send({ error: 'Invalid or expired refresh token' })
      }

      if (storedToken.user.isBanned) {
        return reply.status(403).send({ error: 'Account banned' })
      }

      // Rotate: delete old, create new
      await prisma.refreshToken.delete({ where: { id: storedToken.id } })

      const newAccessToken = fastify.jwt.sign(
        { userId: storedToken.userId, isGuest: false, role: storedToken.user.role },
        { expiresIn: '15m' }
      )

      const newRefreshToken = nanoid(64)

      await prisma.refreshToken.create({
        data: {
          token: newRefreshToken,
          userId: storedToken.userId,
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      })

      reply.setCookie('refreshToken', newRefreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 7 * 24 * 60 * 60,
      })

      return reply.send({ accessToken: newAccessToken })
    } catch (error) {
      console.error('Refresh error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ─── Logout ─────────────────────────────────────────────────────────────
  fastify.post('/logout', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const refreshToken = request.cookies.refreshToken

      if (refreshToken) {
        await prisma.refreshToken.deleteMany({ where: { token: refreshToken } })
      }

      reply.clearCookie('refreshToken', { path: '/' })
      return reply.send({ message: 'Logged out successfully' })
    } catch (error) {
      console.error('Logout error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ─── Get current user ────────────────────────────────────────────────────
  fastify.get('/me', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId

      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          username: true,
          email: true,
          avatar: true,
          role: true,
          isGuest: true,
          createdAt: true,
          lastSeen: true,
          preferences: true,
        },
      })

      if (!user) {
        return reply.status(404).send({ error: 'User not found' })
      }

      return reply.send({ user })
    } catch (error) {
      console.error('Get user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ─── Delete current user ─────────────────────────────────────────────────
  fastify.delete('/me', {
    preHandler: [fastify.authenticate],
  }, async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const userId = (request.user as { userId: string }).userId

      await prisma.refreshToken.deleteMany({ where: { userId } })
      await prisma.user.delete({ where: { id: userId } })

      reply.clearCookie('refreshToken', { path: '/' })
      return reply.send({ success: true })
    } catch (error) {
      console.error('Delete user error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })

  // ─── Guest login ─────────────────────────────────────────────────────────
  fastify.post('/guest', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const user = await prisma.user.create({
        data: {
          username: `Guest_${nanoid(6).toUpperCase()}`,
          isGuest: true,
          role: 'ROLE_GUEST',
          preferences: { create: {} },
        },
        select: {
          id: true,
          username: true,
          role: true,
          isGuest: true,
          createdAt: true,
        },
      })

      const accessToken = fastify.jwt.sign(
        { userId: user.id, isGuest: true, role: 'ROLE_GUEST' },
        { expiresIn: '24h' }
      )

      await logAudit({
        actorId: user.id,
        action: 'guest_login',
        entityType: 'user',
        entityId: user.id,
      })

      return reply.status(201).send({ user, accessToken })
    } catch (error) {
      console.error('Guest login error:', error)
      return reply.status(500).send({ error: 'Internal server error' })
    }
  })
}
