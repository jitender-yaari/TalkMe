import Fastify from 'fastify'
import cors from '@fastify/cors'
import helmet from '@fastify/helmet'
import rateLimit from '@fastify/rate-limit'
import jwt from '@fastify/jwt'
import cookie from '@fastify/cookie'
import { Server } from 'socket.io'
// import { createServer } from 'http'
import { randomBytes } from 'node:crypto'
import type { FastifyError } from 'fastify'
import { config } from './config/index.js'
import { authRoutes } from './modules/auth/auth.routes.js'
import { messagingRoutes } from './modules/messaging/messaging.routes.js'
import { socialRoutes } from './modules/social/social.routes.js'
import { roomRoutes } from './modules/room/room.routes.js'
import { adminRoutes, superAdminRoutes } from './modules/admin/admin.routes.js'
import { setupChatSocket } from './sockets/chat.js'
import { setupMessagingSocket } from './sockets/messaging.js'
import { setupSocialSocket } from './sockets/social.js'
import { setupRoomSocket } from './sockets/room.js'

// Extend Fastify type
declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (request: any, reply: any) => Promise<void>
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: { userId: string; isGuest: boolean; role: string }
    user: { userId: string; isGuest: boolean; role: string }
  }
}

async function buildServer() {
  const fastify = Fastify({
    logger: {
      level: config.NODE_ENV === 'production' ? 'info' : 'debug',
      transport: config.NODE_ENV === 'development' 
        ? { target: 'pino-pretty' }
        : undefined,
    },
  })

  // Create HTTP server
  // const httpServer = createServer(fastify.server)
  const httpServer = fastify.server

  // Register plugins
  await fastify.register(cors, {
    origin: config.CORS_ORIGIN.split(','),
    credentials: true,
  })

  await fastify.register(helmet, {
    contentSecurityPolicy: false,
  })

  await fastify.register(rateLimit, {
    max: config.RATE_LIMIT_MAX,
    timeWindow: config.RATE_LIMIT_WINDOW,
  })

  await fastify.register(jwt, {
    secret: config.JWT_SECRET,
  })

  await fastify.register(cookie, {
    secret: config.JWT_SECRET,
    hook: 'onRequest',
  })

  // Authentication decorator
  fastify.decorate('authenticate', async (request: any, reply: any) => {
    try {
      await request.jwtVerify()
    } catch (err) {
      reply.status(401).send({ error: 'Unauthorized' })
    }
  })

  // CSRF double-submit cookie — issue a CSRF token endpoint
  // Clients must read this cookie and send it as X-CSRF-Token header on
  // state-mutating requests. The check is enforced per route below.
  fastify.get('/api/csrf-token', async (request, reply) => {
    const token = randomBytes(32).toString('hex')
    reply.setCookie('csrf_token', token, {
      httpOnly: false, // must be JS-readable so the client can read it
      secure: config.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/',
      maxAge: 3600,
    })
    return reply.send({ csrfToken: token })
  })

  // CSRF verification middleware — check token on state-mutating requests
  fastify.addHook('preHandler', async (request, reply) => {
    // Only verify CSRF on state-mutating requests (not GET, HEAD, OPTIONS)
    if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method)) {
      return
    }
    // Skip CSRF check for public endpoints like /api/auth/signup and /api/auth/guest
    if (request.url.startsWith('/api/auth/signup') || request.url.startsWith('/api/auth/guest')) {
      return
    }
    // Skip for socket.io
    if (request.url.startsWith('/socket.io')) {
      return
    }

    const token = request.headers['x-csrf-token'] as string | undefined
    const cookie = request.cookies.csrf_token

    if (!token || !cookie || token !== cookie) {
      return reply.status(403).send({ error: 'Invalid CSRF token' })
    }
  })

  // Health check
  fastify.get('/health', async () => ({ status: 'ok', timestamp: new Date().toISOString() }))

  // API routes
  await fastify.register(authRoutes, { prefix: '/api/auth' })
  await fastify.register(messagingRoutes, { prefix: '/api/messaging' })
  await fastify.register(socialRoutes, { prefix: '/api/social' })
  await fastify.register(roomRoutes, { prefix: '/api/room' })
  await fastify.register(adminRoutes, { prefix: '/api/admin' })
  await fastify.register(superAdminRoutes, { prefix: '/api/super-admin' })

  // Socket.IO setup
  const io = new Server(httpServer, {
    cors: {
      origin: config.CORS_ORIGIN.split(','),
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 60000,
  })

  // Setup socket handlers
  setupChatSocket(io)
  setupMessagingSocket(io)
  setupSocialSocket(io)
  setupRoomSocket(io)

  // Error handler
  fastify.setErrorHandler((error: FastifyError, request, reply) => {
    fastify.log.error(error)
    
    if (error.statusCode === 429) {
      reply.status(429).send({
        error: 'Too many requests',
        message: 'Please slow down',
      })
      return
    }

    reply.status(error.statusCode || 500).send({
      error: error.message || 'Internal server error',
    })
  })

  return { fastify, httpServer, io }
}

async function start() {
  try {
    const { fastify, httpServer } = await buildServer()

    // Start the HTTP server (which includes both Fastify and Socket.IO)
//     httpServer.listen(config.PORT, config.HOST, () => {
//       console.log(`
// ========================================
//   TalkMe Backend Server
// ========================================
//   Environment: ${config.NODE_ENV}
//   HTTP Server: http://${config.HOST}:${config.PORT}
//   Socket.IO:   ws://${config.HOST}:${config.PORT}
//   Health:      http://${config.HOST}:${config.PORT}/health
// ========================================
//       `)
//     })
    await fastify.listen({
      port: config.PORT,
      host: config.HOST,
    })

    // Graceful shutdown
    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`)
      
      httpServer.close(() => {
        console.log('HTTP server closed')
        process.exit(0)
      })

      // Force close after 10 seconds
      setTimeout(() => {
        console.error('Could not close connections in time, forcefully shutting down')
        process.exit(1)
      }, 10000)
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'))
    process.on('SIGINT', () => shutdown('SIGINT'))
  } catch (error) {
    console.error('Error starting server:', error)
    process.exit(1)
  }
}

start()
