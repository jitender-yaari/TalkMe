import { z } from 'zod'

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3001'),
  HOST: z.string().default('0.0.0.0'),
  
  // Database
  DATABASE_URL: z.string().default('postgresql://postgres:postgres@localhost:5432/talkme'),
  
  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),
  
  // JWT
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 chars').default('super-secret-jwt-key-change-in-production-min32chars'),
  JWT_ACCESS_EXPIRY: z.string().default('15m'),
  JWT_REFRESH_EXPIRY: z.string().default('7d'),
  
  // CORS
  CORS_ORIGIN: z.string().default('http://localhost:3000'),
  
  // Rate limiting
  RATE_LIMIT_MAX: z.string().transform(Number).default('100'),
  RATE_LIMIT_WINDOW: z.string().default('1 minute'),

  // Brute-force protection (login)
  LOGIN_MAX_ATTEMPTS: z.string().transform(Number).default('5'),
  LOGIN_LOCK_WINDOW_SECONDS: z.string().transform(Number).default('900'), // 15 min

  // Socket auth
  SOCKET_AUTH_REQUIRED: z.string().default('false'),
})

const parsed = envSchema.safeParse(process.env)

if (!parsed.success) {
  console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors)
}

export const config = parsed.success ? parsed.data : {
  NODE_ENV: 'development' as const,
  PORT: 3001,
  HOST: '0.0.0.0',
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/talkme',
  REDIS_URL: 'redis://localhost:6379',
  JWT_SECRET: 'super-secret-jwt-key-change-in-production-min32chars',
  JWT_ACCESS_EXPIRY: '15m',
  JWT_REFRESH_EXPIRY: '7d',
  CORS_ORIGIN: 'http://localhost:3000',
  RATE_LIMIT_MAX: 100,
  RATE_LIMIT_WINDOW: '1 minute',
  LOGIN_MAX_ATTEMPTS: 5,
  LOGIN_LOCK_WINDOW_SECONDS: 900,
  SOCKET_AUTH_REQUIRED: 'false',
}

export type Config = typeof config
