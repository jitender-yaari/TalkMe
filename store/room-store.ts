import { create } from 'zustand'
import { nanoid } from 'nanoid'
import type { RoomMember, RoomMessage, PrivateChat, PrivateChatMessage } from '@/types'

// Max private chats open at once on desktop
const MAX_OPEN_CHATS = 5
// Max room messages kept in memory
const MAX_ROOM_MESSAGES = 200

interface RoomStore {
  // ---- Room presence ----
  roomId: string | null
  roomName: string
  myMeta: RoomMember | null
  members: RoomMember[]
  memberCount: number
  isJoined: boolean
  isConnecting: boolean

  // ---- Room messages ----
  roomMessages: RoomMessage[]
  typingUsers: Record<string, string> // userId -> username

  // ---- Private chats (multi-popup) ----
  privateChats: Record<string, PrivateChat> // keyed by withUser.userId
  activeChatId: string | null

  // ---- User list search ----
  memberSearch: string

  // ==========================================
  // ROOM ACTIONS
  // ==========================================
  setJoined: (roomId: string, roomName: string, myMeta: RoomMember) => void
  setLeft: () => void
  setConnecting: (v: boolean) => void

  setMembers: (members: RoomMember[], count: number) => void
  addMember: (member: RoomMember) => void
  removeMember: (userId: string) => void

  addRoomMessage: (msg: RoomMessage) => void
  prependRoomMessages: (msgs: RoomMessage[]) => void

  setTypingUser: (userId: string, username: string) => void
  removeTypingUser: (userId: string) => void

  setMemberSearch: (q: string) => void

  // ==========================================
  // PRIVATE CHAT ACTIONS
  // ==========================================
  openPrivateChat: (withUser: RoomMember) => void
  closePrivateChat: (userId: string) => void
  toggleMinimizeChat: (userId: string) => void
  setActiveChatId: (userId: string | null) => void

  addPrivateMessage: (msg: PrivateChatMessage) => void
  setPrivateTyping: (fromUserId: string, isTyping: boolean) => void
  markChatRead: (userId: string) => void

  incrementUnread: (userId: string) => void
}

export const useRoomStore = create<RoomStore>((set, get) => ({
  roomId: null,
  roomName: 'global',
  myMeta: null,
  members: [],
  memberCount: 0,
  isJoined: false,
  isConnecting: false,

  roomMessages: [],
  typingUsers: {},

  privateChats: {},
  activeChatId: null,
  memberSearch: '',

  // ---- Room ----
  setJoined: (roomId, roomName, myMeta) =>
    set({ roomId, roomName, myMeta, isJoined: true, isConnecting: false }),

  setLeft: () =>
    set({
      roomId: null,
      myMeta: null,
      members: [],
      memberCount: 0,
      isJoined: false,
      roomMessages: [],
      typingUsers: {},
    }),

  setConnecting: (v) => set({ isConnecting: v }),

  setMembers: (members, count) => set({ members, memberCount: count }),

  addMember: (member) =>
    set((s) => ({
      members: s.members.some((m) => m.userId === member.userId)
        ? s.members
        : [...s.members, member],
      memberCount: s.members.some((m) => m.userId === member.userId)
        ? s.memberCount
        : s.memberCount + 1,
    })),

  removeMember: (userId) =>
    set((s) => ({
      members: s.members.filter((m) => m.userId !== userId),
      memberCount: Math.max(0, s.memberCount - 1),
    })),

  addRoomMessage: (msg) =>
    set((s) => {
      const messages = [...s.roomMessages, msg]
      return {
        roomMessages: messages.length > MAX_ROOM_MESSAGES
          ? messages.slice(messages.length - MAX_ROOM_MESSAGES)
          : messages,
      }
    }),

  prependRoomMessages: (msgs) =>
    set((s) => ({ roomMessages: [...msgs, ...s.roomMessages] })),

  setTypingUser: (userId, username) =>
    set((s) => ({ typingUsers: { ...s.typingUsers, [userId]: username } })),

  removeTypingUser: (userId) =>
    set((s) => {
      const next = { ...s.typingUsers }
      delete next[userId]
      return { typingUsers: next }
    }),

  setMemberSearch: (q) => set({ memberSearch: q }),

  // ---- Private chats ----
  openPrivateChat: (withUser) => {
    const { privateChats } = get()
    const existing = privateChats[withUser.userId]
    if (existing) {
      set((s) => ({
        privateChats: {
          ...s.privateChats,
          [withUser.userId]: { ...existing, isMinimized: false },
        },
        activeChatId: withUser.userId,
      }))
      return
    }

    // Limit open chats
    const openIds = Object.keys(privateChats)
    let next = { ...privateChats }

    if (openIds.length >= MAX_OPEN_CHATS) {
      // Close the oldest one
      const oldest = openIds[0]
      delete next[oldest]
    }

    next[withUser.userId] = {
      withUser,
      messages: [],
      unreadCount: 0,
      isMinimized: false,
      isTyping: false,
    }

    set({ privateChats: next, activeChatId: withUser.userId })
  },

  closePrivateChat: (userId) =>
    set((s) => {
      const next = { ...s.privateChats }
      delete next[userId]
      return {
        privateChats: next,
        activeChatId: s.activeChatId === userId ? null : s.activeChatId,
      }
    }),

  toggleMinimizeChat: (userId) =>
    set((s) => {
      const chat = s.privateChats[userId]
      if (!chat) return s
      return {
        privateChats: {
          ...s.privateChats,
          [userId]: { ...chat, isMinimized: !chat.isMinimized },
        },
      }
    }),

  setActiveChatId: (userId) => set({ activeChatId: userId }),

  addPrivateMessage: (msg) => {
    const { myMeta, privateChats } = get()
    const isFromMe = msg.fromUser.userId === myMeta?.userId
    const chatKey = isFromMe ? msg.toUserId : msg.fromUser.userId

    set((s) => {
      const chat = s.privateChats[chatKey]
      if (!chat) {
        // Auto-open chat window when receiving from someone not open
        if (!isFromMe) {
          const newChat: PrivateChat = {
            withUser: msg.fromUser,
            messages: [msg],
            unreadCount: s.activeChatId !== chatKey ? 1 : 0,
            isMinimized: false,
            isTyping: false,
          }
          return {
            privateChats: { ...s.privateChats, [chatKey]: newChat },
          }
        }
        return s
      }

      return {
        privateChats: {
          ...s.privateChats,
          [chatKey]: {
            ...chat,
            messages: [...chat.messages, msg],
            unreadCount:
              s.activeChatId !== chatKey && !isFromMe
                ? chat.unreadCount + 1
                : chat.unreadCount,
          },
        },
      }
    })
  },

  setPrivateTyping: (fromUserId, isTyping) =>
    set((s) => {
      const chat = s.privateChats[fromUserId]
      if (!chat) return s
      return {
        privateChats: {
          ...s.privateChats,
          [fromUserId]: { ...chat, isTyping },
        },
      }
    }),

  markChatRead: (userId) =>
    set((s) => {
      const chat = s.privateChats[userId]
      if (!chat) return s
      return {
        privateChats: {
          ...s.privateChats,
          [userId]: { ...chat, unreadCount: 0 },
        },
      }
    }),

  incrementUnread: (userId) =>
    set((s) => {
      const chat = s.privateChats[userId]
      if (!chat) return s
      return {
        privateChats: {
          ...s.privateChats,
          [userId]: { ...chat, unreadCount: chat.unreadCount + 1 },
        },
      }
    }),
}))
