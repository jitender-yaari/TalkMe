export type UserRole = 'ROLE_GUEST' | 'ROLE_USER' | 'ROLE_ADMIN' | 'ROLE_SUPER_ADMIN'

// ==========================================
// TALK TO STRANGERS — ROOM TYPES
// ==========================================

export interface RoomMember {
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

export interface RoomMessage {
  id: string
  type: 'text' | 'system' | 'join' | 'leave'
  content: string
  user: RoomMember
  createdAt: string
}

export interface PrivateChatMessage {
  id: string
  content: string
  fromUser: RoomMember
  toUserId: string
  tempId?: string
  createdAt: string
}

export interface PrivateChat {
  /** The user we are chatting with */
  withUser: RoomMember
  messages: PrivateChatMessage[]
  unreadCount: number
  isMinimized: boolean
  isTyping: boolean
}

export interface RoomState {
  roomId: string | null
  roomName: string
  myMeta: RoomMember | null
  members: RoomMember[]
  messages: RoomMessage[]
  typingUsers: Record<string, string> // userId -> username
  isJoined: boolean
  isConnecting: boolean
  memberCount: number
}

// ==========================================
// SOCIAL TYPES
// ==========================================

export type FriendshipStatus = 'none' | 'friends' | 'request_sent' | 'request_received'

export interface UserProfile {
  id: string
  userId: string
  bio?: string | null
  age?: number | null
  gender?: string | null
  region?: string | null
  country?: string | null
  interests: string[]
  languages: string[]
  nickname?: string | null
}

export interface SocialUser {
  id: string
  username: string
  avatar?: string
  lastSeen: Date
  isOnline: boolean
  profile?: UserProfile | null
  friendshipStatus: FriendshipStatus
  isFriend?: boolean
}

export interface FriendRequest {
  id: string
  user: SocialUser
  createdAt: Date
}

export interface Friend {
  id: string
  username: string
  avatar?: string
  lastSeen: Date
  isOnline: boolean
  profile?: UserProfile | null
  friendsSince: Date
  friendshipId: string
}

export interface SocialUserDetail extends SocialUser {
  createdAt: Date
  isBlocked: boolean
  isBlockedBy: boolean
  stats: {
    totalFriends: number
    mutualFriends: number
  }
}

export interface User {
  id: string
  username: string
  email?: string
  avatar?: string
  photos?: string[]   // up to 4 compressed base64/data-url images
  role: UserRole
  isGuest: boolean
  createdAt: Date
  lastSeen?: Date
}

export interface Message {
  id: string
  content: string
  senderId: string
  roomId: string
  timestamp: Date
  status: 'sending' | 'sent' | 'delivered' | 'read'
  type: 'text' | 'system'
}

export interface ChatRoom {
  id: string
  participants: string[]
  createdAt: Date
  isActive: boolean
}

export interface GuestSession {
  id: string
  sessionId: string
  createdAt: Date
  expiresAt: Date
}

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'reconnecting'

export type ChatState = 'idle' | 'searching' | 'matched' | 'chatting' | 'disconnected'

export interface TypingState {
  isTyping: boolean
  userId: string
}

export interface SocketEvents {
  connect: () => void
  disconnect: () => void
  joinQueue: () => void
  leaveQueue: () => void
  matchFound: (data: { roomId: string; partnerId: string }) => void
  sendMessage: (data: { content: string; roomId: string }) => void
  receiveMessage: (message: Message) => void
  typing: (roomId: string) => void
  stopTyping: (roomId: string) => void
  partnerTyping: (isTyping: boolean) => void
  nextMatch: () => void
  leaveRoom: () => void
  partnerLeft: () => void
  error: (error: string) => void
  onlineCount: (count: number) => void
}

export interface UserPreferences {
  theme: 'light' | 'dark' | 'system'
  soundEnabled: boolean
  notificationsEnabled: boolean
  showOnlineStatus: boolean
}

export interface Report {
  id: string
  reporterId: string
  reportedUserId: string
  reason: string
  description?: string
  status: 'pending' | 'reviewed' | 'resolved'
  createdAt: Date
}

export interface BlockedUser {
  id: string
  blockedUserId: string
  userId: string
  createdAt: Date
}

export interface AdminStats {
  totalUsers: number
  onlineUsers: number
  activeChats: number
  totalMessages: number
  pendingReports: number
}

// ==========================================
// PRIVATE MESSAGING TYPES
// ==========================================

export interface ConversationPartner {
  id: string
  username: string
  avatar?: string
  lastSeen?: Date
}

export interface Conversation {
  id: string
  partner: ConversationPartner
  lastMessageAt: Date | null
  lastMessagePreview: string | null
  unreadCount: number
  isArchived: boolean
  createdAt: Date
}

export interface DirectMessage {
  id: string
  content: string
  type: 'text' | 'image' | 'system'
  conversationId: string
  senderId: string
  sender: {
    id: string
    username: string
    avatar?: string
  }
  readAt?: Date | null
  createdAt: Date
  // For optimistic UI
  tempId?: string
  status?: 'sending' | 'sent' | 'error'
}

export interface MessagingSocketEvents {
  join_conversation: (conversationId: string) => void
  leave_conversation: (conversationId: string) => void
  send_message: (data: {
    conversationId: string
    content: string
    type?: 'text' | 'image'
    tempId?: string
  }) => void
  new_message: (message: DirectMessage & { tempId?: string }) => void
  message_notification: (data: {
    conversationId: string
    message: DirectMessage
    senderId: string
  }) => void
  message_error: (data: { tempId?: string; error: string }) => void
  typing_start: (conversationId: string) => void
  typing_stop: (conversationId: string) => void
  partner_typing: (data: { conversationId: string; userId: string }) => void
  partner_stopped_typing: (data: { conversationId: string; userId: string }) => void
  mark_read: (conversationId: string) => void
  messages_read: (data: { conversationId: string; readBy: string; readAt: Date }) => void
}
