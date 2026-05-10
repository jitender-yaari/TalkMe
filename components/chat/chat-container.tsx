'use client'

import { useRef, useEffect, useCallback, useState } from 'react'
import { AnimatePresence } from 'framer-motion'
import { ChatMessage } from './chat-message'
import { ChatInput } from './chat-input'
import { TypingIndicator } from './typing-indicator'
import { IdleState } from './idle-state'
import { SearchingState } from './searching-state'
import { MatchFoundState } from './match-found-state'
import { ChatHeader } from './chat-header'
import { useChatStore } from '@/store/chat-store'
import { useAuthStore } from '@/store/auth-store'
import type { Message } from '@/types'

// Demo mode - simulates the chat experience without backend
function useDemoChat() {
  const {
    chatState,
    setChatState,
    messages,
    addMessage,
    clearMessages,
    setOnlineCount,
    partnerTyping,
    setPartnerTyping,
    setCurrentRoomId,
    setPartnerId,
  } = useChatStore()
  const { user } = useAuthStore()

  useEffect(() => {
    // Set demo online count
    setOnlineCount(Math.floor(Math.random() * 5000) + 2000)
    
    // Randomly update online count
    const interval = setInterval(() => {
      setOnlineCount((prev: number) => prev + Math.floor(Math.random() * 21) - 10)
    }, 5000)
    
    return () => clearInterval(interval)
  }, [setOnlineCount])

  const startSearch = useCallback(() => {
    setChatState('searching')
    
    // Simulate finding a match
    const searchTime = Math.random() * 2000 + 1000
    setTimeout(() => {
      setCurrentRoomId(`room_${Date.now()}`)
      setPartnerId(`stranger_${Date.now()}`)
      setChatState('matched')
      clearMessages()
      
      // Add system message
      addMessage({
        id: `sys_${Date.now()}`,
        content: 'You are now connected with a stranger. Say hi!',
        senderId: 'system',
        roomId: 'demo',
        timestamp: new Date(),
        status: 'delivered',
        type: 'system',
      })
      
      // Transition to chatting
      setTimeout(() => setChatState('chatting'), 500)
    }, searchTime)
  }, [setChatState, setCurrentRoomId, setPartnerId, clearMessages, addMessage])

  const cancelSearch = useCallback(() => {
    setChatState('idle')
  }, [setChatState])

  const sendMessage = useCallback((content: string) => {
    if (!user) return

    const message: Message = {
      id: `msg_${Date.now()}`,
      content,
      senderId: user.id,
      roomId: 'demo',
      timestamp: new Date(),
      status: 'sent',
      type: 'text',
    }
    addMessage(message)

    // Simulate stranger response
    if (Math.random() > 0.3) {
      setPartnerTyping(true)
      
      const responses = [
        'Hey! How are you doing?',
        'Nice to meet you! Where are you from?',
        "That's interesting! Tell me more",
        'Haha, that\'s funny!',
        'I totally agree with you',
        'What do you like to do for fun?',
        'Cool! I love that too',
        'Really? That\'s awesome!',
        'I was just thinking about that!',
        'No way! What a coincidence',
      ]
      
      const delay = Math.random() * 2000 + 1500
      setTimeout(() => {
        setPartnerTyping(false)
        addMessage({
          id: `msg_${Date.now()}_stranger`,
          content: responses[Math.floor(Math.random() * responses.length)],
          senderId: 'stranger',
          roomId: 'demo',
          timestamp: new Date(),
          status: 'delivered',
          type: 'text',
        })
      }, delay)
    }
  }, [user, addMessage, setPartnerTyping])

  const nextMatch = useCallback(() => {
    clearMessages()
    setChatState('searching')
    
    // Simulate finding a new match
    const searchTime = Math.random() * 2000 + 500
    setTimeout(() => {
      setCurrentRoomId(`room_${Date.now()}`)
      setPartnerId(`stranger_${Date.now()}`)
      setChatState('matched')
      
      addMessage({
        id: `sys_${Date.now()}`,
        content: 'You are now connected with a stranger. Say hi!',
        senderId: 'system',
        roomId: 'demo',
        timestamp: new Date(),
        status: 'delivered',
        type: 'system',
      })
      
      setTimeout(() => setChatState('chatting'), 500)
    }, searchTime)
  }, [clearMessages, setChatState, setCurrentRoomId, setPartnerId, addMessage])

  const stopChat = useCallback(() => {
    clearMessages()
    setChatState('idle')
    setCurrentRoomId(null)
    setPartnerId(null)
    setPartnerTyping(false)
  }, [clearMessages, setChatState, setCurrentRoomId, setPartnerId, setPartnerTyping])

  return {
    chatState,
    messages,
    partnerTyping,
    startSearch,
    cancelSearch,
    sendMessage,
    nextMatch,
    stopChat,
  }
}

export function ChatContainer() {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const {
    chatState,
    messages,
    partnerTyping,
    startSearch,
    cancelSearch,
    sendMessage,
    nextMatch,
    stopChat,
  } = useDemoChat()
  
  const [reportDialogOpen, setReportDialogOpen] = useState(false)

  // Auto-scroll to bottom
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages, partnerTyping, scrollToBottom])

  const handleReport = () => {
    setReportDialogOpen(true)
  }

  return (
    <div className="flex flex-col h-screen bg-background pt-16">
      <ChatHeader
        chatState={chatState}
        onNext={nextMatch}
        onStop={stopChat}
        onReport={handleReport}
      />

      <main className="flex-1 flex flex-col overflow-hidden">
        <AnimatePresence mode="wait">
          {chatState === 'idle' && (
            <IdleState key="idle" onStart={startSearch} />
          )}

          {chatState === 'searching' && (
            <SearchingState key="searching" onCancel={cancelSearch} />
          )}

          {chatState === 'matched' && (
            <MatchFoundState key="matched" />
          )}

          {(chatState === 'chatting' || chatState === 'disconnected') && (
            <div key="chatting" className="flex-1 flex flex-col overflow-hidden">
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {messages.map((message) => (
                  <ChatMessage key={message.id} message={message} />
                ))}
                
                {partnerTyping && <TypingIndicator />}
                
                <div ref={messagesEndRef} />
              </div>

              {/* Input */}
              <ChatInput
                onSend={sendMessage}
                disabled={chatState === 'disconnected'}
                placeholder={
                  chatState === 'disconnected'
                    ? 'Stranger has disconnected'
                    : 'Type a message...'
                }
              />
            </div>
          )}
        </AnimatePresence>
      </main>
    </div>
  )
}
