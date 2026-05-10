/**
 * IndexedDB-backed guest chat storage.
 *
 * Guest users must NOT have their chat history stored in the backend DB.
 * This module stores and restores chat messages for guests in the browser.
 *
 * Storage structure:
 *   DB name:    talkme_guest
 *   Stores:
 *     chat_messages  — talk-to-strangers matchmaking chat (keyed by roomId + id)
 *     room_messages  — public room messages (keyed by roomName + id)
 *     private_messages — room-scoped private popup chats (keyed by with_userId + id)
 *
 * All stores are cleared on guest logout / manual reset.
 */

const DB_NAME = 'talkme_guest'
const DB_VERSION = 1

// ──────────────────────────────────────────────────────────────────────────
// DB initialisation
// ──────────────────────────────────────────────────────────────────────────

let _db: IDBDatabase | null = null

function openDB(): Promise<IDBDatabase> {
  if (_db) return Promise.resolve(_db)

  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)

    req.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result

      // Talk-to-strangers matchmaking chat
      if (!db.objectStoreNames.contains('chat_messages')) {
        const store = db.createObjectStore('chat_messages', { keyPath: 'id' })
        store.createIndex('by_roomId', 'roomId', { unique: false })
        store.createIndex('by_timestamp', 'timestamp', { unique: false })
      }

      // Public room messages
      if (!db.objectStoreNames.contains('room_messages')) {
        const store = db.createObjectStore('room_messages', { keyPath: 'id' })
        store.createIndex('by_roomName', 'roomName', { unique: false })
        store.createIndex('by_createdAt', 'createdAt', { unique: false })
      }

      // Room-scoped private popup messages
      if (!db.objectStoreNames.contains('private_messages')) {
        const store = db.createObjectStore('private_messages', { keyPath: 'id' })
        store.createIndex('by_withUserId', 'withUserId', { unique: false })
        store.createIndex('by_createdAt', 'createdAt', { unique: false })
      }
    }

    req.onsuccess = (event) => {
      _db = (event.target as IDBOpenDBRequest).result
      resolve(_db)
    }

    req.onerror = () => reject(req.error)
  })
}

// ──────────────────────────────────────────────────────────────────────────
// Generic helpers
// ──────────────────────────────────────────────────────────────────────────

async function put<T extends object>(storeName: string, record: T): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).put(record)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

async function getByIndex<T>(
  storeName: string,
  indexName: string,
  value: IDBValidKey
): Promise<T[]> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly')
    const req = tx.objectStore(storeName).index(indexName).getAll(value)
    req.onsuccess = () => resolve(req.result as T[])
    req.onerror = () => reject(req.error)
  })
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDB()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite')
    tx.objectStore(storeName).clear()
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

// ──────────────────────────────────────────────────────────────────────────
// Chat messages (matchmaking rooms)
// ──────────────────────────────────────────────────────────────────────────

export interface GuestChatMessage {
  id: string
  roomId: string
  content: string
  senderId: string
  senderUsername: string
  timestamp: number
  type: 'text' | 'system'
}

export const guestChatStorage = {
  async save(msg: GuestChatMessage): Promise<void> {
    if (typeof window === 'undefined') return
    try {
      await put('chat_messages', msg)
    } catch (err) {
      console.warn('[GuestStorage] chat save failed:', err)
    }
  },

  async getByRoom(roomId: string): Promise<GuestChatMessage[]> {
    if (typeof window === 'undefined') return []
    try {
      const msgs = await getByIndex<GuestChatMessage>('chat_messages', 'by_roomId', roomId)
      return msgs.sort((a, b) => a.timestamp - b.timestamp)
    } catch (err) {
      console.warn('[GuestStorage] chat getByRoom failed:', err)
      return []
    }
  },

  async clear(): Promise<void> {
    if (typeof window === 'undefined') return
    try {
      await clearStore('chat_messages')
    } catch (err) {
      console.warn('[GuestStorage] chat clear failed:', err)
    }
  },
}

// ──────────────────────────────────────────────────────────────────────────
// Room messages (public social rooms)
// ──────────────────────────────────────────────────────────────────────────

export interface GuestRoomMessage {
  id: string
  roomName: string
  content: string
  type: 'text' | 'system' | 'join' | 'leave'
  user: {
    userId: string
    username: string
    avatar?: string
    isGuest: boolean
  }
  createdAt: string
}

export const guestRoomStorage = {
  async save(msg: GuestRoomMessage): Promise<void> {
    if (typeof window === 'undefined') return
    try {
      await put('room_messages', msg)
    } catch (err) {
      console.warn('[GuestStorage] room save failed:', err)
    }
  },

  async getByRoom(roomName: string): Promise<GuestRoomMessage[]> {
    if (typeof window === 'undefined') return []
    try {
      const msgs = await getByIndex<GuestRoomMessage>('room_messages', 'by_roomName', roomName)
      return msgs.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )
    } catch (err) {
      console.warn('[GuestStorage] room getByRoom failed:', err)
      return []
    }
  },

  async clear(): Promise<void> {
    if (typeof window === 'undefined') return
    try {
      await clearStore('room_messages')
    } catch (err) {
      console.warn('[GuestStorage] room clear failed:', err)
    }
  },
}

// ──────────────────────────────────────────────────────────────────────────
// Private popup messages (room-scoped private chat between two users)
// ──────────────────────────────────────────────────────────────────────────

export interface GuestPrivateMessage {
  id: string
  withUserId: string // the other party
  content: string
  fromUserId: string
  fromUsername: string
  createdAt: string
}

export const guestPrivateStorage = {
  async save(msg: GuestPrivateMessage): Promise<void> {
    if (typeof window === 'undefined') return
    try {
      await put('private_messages', msg)
    } catch (err) {
      console.warn('[GuestStorage] private save failed:', err)
    }
  },

  async getByUser(withUserId: string): Promise<GuestPrivateMessage[]> {
    if (typeof window === 'undefined') return []
    try {
      const msgs = await getByIndex<GuestPrivateMessage>(
        'private_messages',
        'by_withUserId',
        withUserId
      )
      return msgs.sort(
        (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      )
    } catch (err) {
      console.warn('[GuestStorage] private getByUser failed:', err)
      return []
    }
  },

  async clear(): Promise<void> {
    if (typeof window === 'undefined') return
    try {
      await clearStore('private_messages')
    } catch (err) {
      console.warn('[GuestStorage] private clear failed:', err)
    }
  },
}

// ──────────────────────────────────────────────────────────────────────────
// Clear ALL guest data (call on logout / manual reset)
// ──────────────────────────────────────────────────────────────────────────

export async function clearAllGuestStorage(): Promise<void> {
  if (typeof window === 'undefined') return
  await Promise.allSettled([
    guestChatStorage.clear(),
    guestRoomStorage.clear(),
    guestPrivateStorage.clear(),
  ])
}
