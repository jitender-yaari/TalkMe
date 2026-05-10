import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Message, ChatState, ConnectionStatus, User } from '@/types'

interface ChatStore {
  // Connection state
  connectionStatus: ConnectionStatus
  setConnectionStatus: (status: ConnectionStatus) => void
  
  // Chat state
  chatState: ChatState
  setChatState: (state: ChatState) => void
  
  // Room
  currentRoomId: string | null
  setCurrentRoomId: (roomId: string | null) => void
  
  // Messages
  messages: Message[]
  addMessage: (message: Message) => void
  clearMessages: () => void
  updateMessageStatus: (messageId: string, status: Message['status']) => void
  
  // Partner
  partnerId: string | null
  setPartnerId: (id: string | null) => void
  partnerTyping: boolean
  setPartnerTyping: (typing: boolean) => void
  
  // Online count
  onlineCount: number
  setOnlineCount: (count: number) => void
  
  // User
  currentUser: User | null
  setCurrentUser: (user: User | null) => void
  
  // Sound settings
  soundEnabled: boolean
  toggleSound: () => void
  
  // Reset
  resetChat: () => void
}

export const useChatStore = create<ChatStore>()(
  persist(
    (set) => ({
      // Connection state
      connectionStatus: 'disconnected',
      setConnectionStatus: (status) => set({ connectionStatus: status }),
      
      // Chat state
      chatState: 'idle',
      setChatState: (state) => set({ chatState: state }),
      
      // Room
      currentRoomId: null,
      setCurrentRoomId: (roomId) => set({ currentRoomId: roomId }),
      
      // Messages
      messages: [],
      addMessage: (message) => set((state) => ({ 
        messages: [...state.messages, message] 
      })),
      clearMessages: () => set({ messages: [] }),
      updateMessageStatus: (messageId, status) => set((state) => ({
        messages: state.messages.map(m => 
          m.id === messageId ? { ...m, status } : m
        )
      })),
      
      // Partner
      partnerId: null,
      setPartnerId: (id) => set({ partnerId: id }),
      partnerTyping: false,
      setPartnerTyping: (typing) => set({ partnerTyping: typing }),
      
      // Online count
      onlineCount: 0,
      setOnlineCount: (count) => set({ onlineCount: count }),
      
      // User
      currentUser: null,
      setCurrentUser: (user) => set({ currentUser: user }),
      
      // Sound
      soundEnabled: true,
      toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
      
      // Reset
      resetChat: () => set({
        chatState: 'idle',
        currentRoomId: null,
        messages: [],
        partnerId: null,
        partnerTyping: false,
      }),
    }),
    {
      name: 'talkme-chat-store',
      partialize: (state) => ({ 
        soundEnabled: state.soundEnabled,
        currentUser: state.currentUser,
      }),
    }
  )
)
