import Redis from 'ioredis'
import { config } from '../config/index.js'

// Redis client singleton
let redis: Redis | null = null

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      lazyConnect: true,
    })

    redis.on('error', (err) => {
      console.error('Redis error:', err)
    })

    redis.on('connect', () => {
      console.log('Connected to Redis')
    })
  }
  return redis
}

// Matchmaking queue operations
export const matchmakingQueue = {
  // Add user to matchmaking queue
  async join(userId: string): Promise<void> {
    const redis = getRedis()
    await redis.zadd('matchmaking:queue', Date.now(), userId)
  },

  // Remove user from queue
  async leave(userId: string): Promise<void> {
    const redis = getRedis()
    await redis.zrem('matchmaking:queue', userId)
  },

  // Get oldest waiting user
  async getNextUser(): Promise<string | null> {
    const redis = getRedis()
    const result = await redis.zrange('matchmaking:queue', 0, 0)
    return result[0] || null
  },

  // Pop oldest waiting user
  async popNextUser(): Promise<string | null> {
    const redis = getRedis()
    const result = await redis.zpopmin('matchmaking:queue')
    return result[0] || null
  },

  // Check if user is in queue
  async isInQueue(userId: string): Promise<boolean> {
    const redis = getRedis()
    const score = await redis.zscore('matchmaking:queue', userId)
    return score !== null
  },

  // Get queue size
  async size(): Promise<number> {
    const redis = getRedis()
    return redis.zcard('matchmaking:queue')
  },
}

// Online users tracking
export const onlineUsers = {
  // Set user online
  async setOnline(userId: string, socketId: string): Promise<void> {
    const redis = getRedis()
    await redis.hset('online:users', userId, socketId)
    await redis.hset('online:sockets', socketId, userId)
  },

  // Set user offline
  async setOffline(userId: string, socketId: string): Promise<void> {
    const redis = getRedis()
    await redis.hdel('online:users', userId)
    await redis.hdel('online:sockets', socketId)
  },

  // Get user's socket ID
  async getSocketId(userId: string): Promise<string | null> {
    const redis = getRedis()
    return redis.hget('online:users', userId)
  },

  // Get user ID by socket
  async getUserId(socketId: string): Promise<string | null> {
    const redis = getRedis()
    return redis.hget('online:sockets', socketId)
  },

  // Check if user is online
  async isOnline(userId: string): Promise<boolean> {
    const redis = getRedis()
    const socketId = await redis.hget('online:users', userId)
    return socketId !== null
  },

  // Get total online count
  async count(): Promise<number> {
    const redis = getRedis()
    return redis.hlen('online:users')
  },

  async getAll(): Promise<Record<string, string>> {
    const redis = getRedis()
    return redis.hgetall('online:users')
  },
}

// Active rooms
export const activeRooms = {
  // Create room with participants
  async create(roomId: string, user1: string, user2: string): Promise<void> {
    const redis = getRedis()
    await redis.hset(`room:${roomId}`, {
      user1,
      user2,
      createdAt: Date.now().toString(),
      active: 'true',
    })
    await redis.hset('user:rooms', user1, roomId)
    await redis.hset('user:rooms', user2, roomId)
  },

  // Get room
  async get(roomId: string): Promise<{ user1: string; user2: string; createdAt: string; active: string } | null> {
    const redis = getRedis()
    const room = await redis.hgetall(`room:${roomId}`)
    if (!room || Object.keys(room).length === 0) return null
    return room as { user1: string; user2: string; createdAt: string; active: string }
  },

  // Get user's current room
  async getUserRoom(userId: string): Promise<string | null> {
    const redis = getRedis()
    return redis.hget('user:rooms', userId)
  },

  // Delete room
  async delete(roomId: string): Promise<void> {
    const redis = getRedis()
    const room = await activeRooms.get(roomId)
    if (room) {
      await redis.hdel('user:rooms', room.user1)
      await redis.hdel('user:rooms', room.user2)
    }
    await redis.del(`room:${roomId}`)
  },

  // Get partner in room
  async getPartner(roomId: string, userId: string): Promise<string | null> {
    const room = await activeRooms.get(roomId)
    if (!room) return null
    return room.user1 === userId ? room.user2 : room.user1
  },
}

// Recent matches (to prevent re-matching)
export const recentMatches = {
  // Add recent match
  async add(user1: string, user2: string): Promise<void> {
    const redis = getRedis()
    const key1 = `recent:${user1}`
    const key2 = `recent:${user2}`
    
    await redis.lpush(key1, user2)
    await redis.ltrim(key1, 0, 9) // Keep last 10
    await redis.expire(key1, 3600) // 1 hour expiry
    
    await redis.lpush(key2, user1)
    await redis.ltrim(key2, 0, 9)
    await redis.expire(key2, 3600)
  },

  // Check if recently matched
  async wasRecentlyMatched(user1: string, user2: string): Promise<boolean> {
    const redis = getRedis()
    const recent = await redis.lrange(`recent:${user1}`, 0, -1)
    return recent.includes(user2)
  },
}

// Typing state
export const typingState = {
  // Set typing
  async setTyping(roomId: string, userId: string, isTyping: boolean): Promise<void> {
    const redis = getRedis()
    if (isTyping) {
      await redis.setex(`typing:${roomId}:${userId}`, 5, 'true')
    } else {
      await redis.del(`typing:${roomId}:${userId}`)
    }
  },

  // Check if typing
  async isTyping(roomId: string, userId: string): Promise<boolean> {
    const redis = getRedis()
    const result = await redis.get(`typing:${roomId}:${userId}`)
    return result === 'true'
  },
}

// ==========================================
// TALK TO STRANGERS — ROOM PRESENCE
// ==========================================

export interface RoomMemberMeta {
  userId: string
  username: string
  avatar?: string
  isGuest: boolean
  gender?: string
  country?: string
  nickname?: string
  joinedAt: number
  socketId: string
}

export const roomPresence = {
  // Add a member to a room (hash: room:<roomId>:members -> userId -> JSON meta)
  async join(roomId: string, meta: RoomMemberMeta): Promise<void> {
    const redis = getRedis()
    await redis.hset(`room:${roomId}:members`, meta.userId, JSON.stringify(meta))
    // Also track which room the socket is in
    await redis.hset('room:socket:map', meta.socketId, `${roomId}:${meta.userId}`)
    // Bump total member count cache
    await redis.incr(`room:${roomId}:count`)
  },

  // Remove a member from a room
  async leave(roomId: string, userId: string, socketId: string): Promise<void> {
    const redis = getRedis()
    await redis.hdel(`room:${roomId}:members`, userId)
    await redis.hdel('room:socket:map', socketId)
    const count = await redis.decr(`room:${roomId}:count`)
    if (count <= 0) await redis.del(`room:${roomId}:count`)
  },

  // Get all current members
  async getMembers(roomId: string): Promise<RoomMemberMeta[]> {
    const redis = getRedis()
    const raw = await redis.hgetall(`room:${roomId}:members`)
    if (!raw) return []
    return Object.values(raw).map((v) => JSON.parse(v) as RoomMemberMeta)
  },

  // Get member count
  async count(roomId: string): Promise<number> {
    const redis = getRedis()
    const c = await redis.get(`room:${roomId}:count`)
    return parseInt(c || '0', 10)
  },

  // Lookup which room+user a socket belongs to
  async getSocketRoom(socketId: string): Promise<{ roomId: string; userId: string } | null> {
    const redis = getRedis()
    const val = await redis.hget('room:socket:map', socketId)
    if (!val) return null
    const [roomId, userId] = val.split(':')
    return { roomId, userId }
  },

  // Update member meta (e.g. typing state embedded in meta)
  async updateMeta(roomId: string, userId: string, patch: Partial<RoomMemberMeta>): Promise<void> {
    const redis = getRedis()
    const raw = await redis.hget(`room:${roomId}:members`, userId)
    if (!raw) return
    const meta = JSON.parse(raw) as RoomMemberMeta
    await redis.hset(`room:${roomId}:members`, userId, JSON.stringify({ ...meta, ...patch }))
  },
}

// ==========================================
// ROOM PRIVATE CHAT (popup-to-popup)
// Reuses onlineUsers for socket lookup
// ==========================================

export const roomPrivateChat = {
  // Store a typing flag between two users (scoped to room)
  async setTyping(roomId: string, fromUserId: string, toUserId: string, isTyping: boolean): Promise<void> {
    const redis = getRedis()
    const key = `rpc:typing:${roomId}:${fromUserId}:${toUserId}`
    if (isTyping) {
      await redis.setex(key, 5, '1')
    } else {
      await redis.del(key)
    }
  },
}

export { redis }
