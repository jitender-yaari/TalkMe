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
import { useSocket } from '@/hooks/use-socket'
import { useChatStore } from '@/store/chat-store'

export function ChatContainer() {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const { chatState, messages, partnerTyping } = useChatStore()
  const {
    connect,
    disconnect,
    joinQueue,
    leaveQueue,
    sendMessage,
    nextMatch,
    stopChat,
    startTyping,
    stopTyping,
  } = useSocket()
  
  const [reportDialogOpen, setReportDialogOpen] = useState(false)

  useEffect(() => {
    connect()
    return () => disconnect()
  }, [connect, disconnect])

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
            <IdleState key="idle" onStart={joinQueue} />
          )}

          {chatState === 'searching' && (
            <SearchingState key="searching" onCancel={leaveQueue} />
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
                onTypingStart={startTyping}
                onTypingStop={stopTyping}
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
