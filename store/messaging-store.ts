import { create } from 'zustand'
import type { Conversation, DirectMessage, ConversationPartner } from '@/types'

interface MessagingState {
  // Conversations list
  conversations: Conversation[]
  conversationsLoading: boolean
  conversationsError: string | null
  hasMoreConversations: boolean
  nextCursor: string | null

  // Current conversation
  currentConversationId: string | null
  currentPartner: ConversationPartner | null
  messages: DirectMessage[]
  messagesLoading: boolean
  messagesError: string | null
  hasMoreMessages: boolean
  messageCursor: string | null

  // UI state
  partnerTyping: boolean
  totalUnreadCount: number

  // Actions - Conversations
  setConversations: (conversations: Conversation[], nextCursor: string | null) => void
  appendConversations: (conversations: Conversation[], nextCursor: string | null) => void
  addConversation: (conversation: Conversation) => void
  updateConversation: (conversationId: string, updates: Partial<Conversation>) => void
  removeConversation: (conversationId: string) => void
  setConversationsLoading: (loading: boolean) => void
  setConversationsError: (error: string | null) => void

  // Actions - Messages
  setCurrentConversation: (conversationId: string | null, partner: ConversationPartner | null) => void
  setMessages: (messages: DirectMessage[], nextCursor: string | null) => void
  prependMessages: (messages: DirectMessage[], nextCursor: string | null) => void
  addMessage: (message: DirectMessage) => void
  updateMessage: (messageId: string, updates: Partial<DirectMessage>) => void
  updateMessageByTempId: (tempId: string, updates: Partial<DirectMessage>) => void
  setMessagesLoading: (loading: boolean) => void
  setMessagesError: (error: string | null) => void

  // Actions - UI
  setPartnerTyping: (typing: boolean) => void
  setTotalUnreadCount: (count: number) => void
  decrementUnreadCount: (conversationId: string) => void
  markConversationRead: (conversationId: string) => void

  // Clear
  clearMessages: () => void
  clearAll: () => void
}

export const useMessagingStore = create<MessagingState>((set, get) => ({
  // Initial state - Conversations
  conversations: [],
  conversationsLoading: false,
  conversationsError: null,
  hasMoreConversations: false,
  nextCursor: null,

  // Initial state - Current conversation
  currentConversationId: null,
  currentPartner: null,
  messages: [],
  messagesLoading: false,
  messagesError: null,
  hasMoreMessages: false,
  messageCursor: null,

  // Initial state - UI
  partnerTyping: false,
  totalUnreadCount: 0,

  // Conversations actions
  setConversations: (conversations, nextCursor) =>
    set({
      conversations,
      nextCursor,
      hasMoreConversations: nextCursor !== null,
      conversationsError: null,
    }),

  appendConversations: (newConversations, nextCursor) =>
    set((state) => ({
      conversations: [...state.conversations, ...newConversations],
      nextCursor,
      hasMoreConversations: nextCursor !== null,
    })),

  addConversation: (conversation) =>
    set((state) => {
      // Check if conversation already exists
      const exists = state.conversations.find((c) => c.id === conversation.id)
      if (exists) {
        // Move to top and update
        return {
          conversations: [
            { ...exists, ...conversation },
            ...state.conversations.filter((c) => c.id !== conversation.id),
          ],
        }
      }
      return {
        conversations: [conversation, ...state.conversations],
      }
    }),

  updateConversation: (conversationId, updates) =>
    set((state) => ({
      conversations: state.conversations.map((conv) =>
        conv.id === conversationId ? { ...conv, ...updates } : conv
      ),
    })),

  removeConversation: (conversationId) =>
    set((state) => ({
      conversations: state.conversations.filter((c) => c.id !== conversationId),
    })),

  setConversationsLoading: (loading) =>
    set({ conversationsLoading: loading }),

  setConversationsError: (error) =>
    set({ conversationsError: error, conversationsLoading: false }),

  // Messages actions
  setCurrentConversation: (conversationId, partner) =>
    set({
      currentConversationId: conversationId,
      currentPartner: partner,
      messages: [],
      messagesError: null,
      hasMoreMessages: false,
      messageCursor: null,
      partnerTyping: false,
    }),

  setMessages: (messages, nextCursor) =>
    set({
      messages,
      messageCursor: nextCursor,
      hasMoreMessages: nextCursor !== null,
      messagesError: null,
    }),

  prependMessages: (newMessages, nextCursor) =>
    set((state) => ({
      messages: [...newMessages, ...state.messages],
      messageCursor: nextCursor,
      hasMoreMessages: nextCursor !== null,
    })),

  addMessage: (message) =>
    set((state) => {
      // Check if message with same tempId already exists (optimistic update)
      if (message.tempId) {
        const exists = state.messages.find(
          (m) => m.tempId === message.tempId || m.id === message.id
        )
        if (exists) {
          return {
            messages: state.messages.map((m) =>
              m.tempId === message.tempId || m.id === message.id
                ? { ...m, ...message, status: 'sent' as const }
                : m
            ),
          }
        }
      }
      return {
        messages: [...state.messages, message],
      }
    }),

  updateMessage: (messageId, updates) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.id === messageId ? { ...msg, ...updates } : msg
      ),
    })),

  updateMessageByTempId: (tempId, updates) =>
    set((state) => ({
      messages: state.messages.map((msg) =>
        msg.tempId === tempId ? { ...msg, ...updates } : msg
      ),
    })),

  setMessagesLoading: (loading) =>
    set({ messagesLoading: loading }),

  setMessagesError: (error) =>
    set({ messagesError: error, messagesLoading: false }),

  // UI actions
  setPartnerTyping: (typing) =>
    set({ partnerTyping: typing }),

  setTotalUnreadCount: (count) =>
    set({ totalUnreadCount: count }),

  decrementUnreadCount: (conversationId) =>
    set((state) => {
      const conv = state.conversations.find((c) => c.id === conversationId)
      const decrement = conv?.unreadCount || 0
      return {
        totalUnreadCount: Math.max(0, state.totalUnreadCount - decrement),
      }
    }),

  markConversationRead: (conversationId) =>
    set((state) => {
      const conv = state.conversations.find((c) => c.id === conversationId)
      const unreadCount = conv?.unreadCount || 0
      return {
        conversations: state.conversations.map((c) =>
          c.id === conversationId ? { ...c, unreadCount: 0 } : c
        ),
        totalUnreadCount: Math.max(0, state.totalUnreadCount - unreadCount),
      }
    }),

  // Clear actions
  clearMessages: () =>
    set({
      currentConversationId: null,
      currentPartner: null,
      messages: [],
      messagesError: null,
      hasMoreMessages: false,
      messageCursor: null,
      partnerTyping: false,
    }),

  clearAll: () =>
    set({
      conversations: [],
      conversationsLoading: false,
      conversationsError: null,
      hasMoreConversations: false,
      nextCursor: null,
      currentConversationId: null,
      currentPartner: null,
      messages: [],
      messagesLoading: false,
      messagesError: null,
      hasMoreMessages: false,
      messageCursor: null,
      partnerTyping: false,
      totalUnreadCount: 0,
    }),
}))
