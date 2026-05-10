'use client'

import {
  memo,
  useRef,
  useEffect,
  useCallback,
  useState,
  KeyboardEvent,
} from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Minus, Send, ChevronUp, User } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useRoomStore } from '@/store/room-store'
import { cn } from '@/lib/utils'
import type { PrivateChat, PrivateChatMessage } from '@/types'
import { format } from 'date-fns'

// ---- Single message bubble ----
const PrivateBubble = memo(function PrivateBubble({
  msg,
  isMine,
}: {
  msg: PrivateChatMessage
  isMine: boolean
}) {
  return (
    <div className={cn('flex gap-2 items-end', isMine ? 'flex-row-reverse' : 'flex-row')}>
      {!isMine && (
        <Avatar className="w-5 h-5 shrink-0 mb-0.5">
          {msg.fromUser.avatar && <AvatarImage src={msg.fromUser.avatar} alt={msg.fromUser.username} />}
          <AvatarFallback className="text-[8px] bg-primary/10 text-primary">
            {msg.fromUser.username.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      )}
      <div
        className={cn(
          'max-w-[75%] px-2.5 py-1.5 rounded-2xl text-sm leading-snug',
          isMine
            ? 'bg-primary text-primary-foreground rounded-br-sm'
            : 'bg-secondary text-foreground rounded-bl-sm'
        )}
      >
        {msg.content}
      </div>
    </div>
  )
})

// ---- Single popup chat window ----
interface PrivateChatWindowProps {
  chat: PrivateChat
  myUserId: string
  onClose: () => void
  onMinimize: () => void
  onSend: (content: string) => void
  onTypingStart: () => void
  onTypingStop: () => void
}

const PrivateChatWindow = memo(function PrivateChatWindow({
  chat,
  myUserId,
  onClose,
  onMinimize,
  onSend,
  onTypingStart,
  onTypingStop,
}: PrivateChatWindowProps) {
  const [draft, setDraft] = useState('')
  const bottomRef = useRef<HTMLDivElement>(null)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isTypingRef = useRef(false)
  const { markChatRead } = useRoomStore()

  // Auto-scroll on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    if (!chat.isMinimized) markChatRead(chat.withUser.userId)
  }, [chat.messages.length, chat.isMinimized, chat.withUser.userId, markChatRead])

  const handleTyping = useCallback((value: string) => {
    setDraft(value)
    if (!isTypingRef.current) {
      isTypingRef.current = true
      onTypingStart()
    }
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
    typingTimerRef.current = setTimeout(() => {
      isTypingRef.current = false
      onTypingStop()
    }, 1500)
  }, [onTypingStart, onTypingStop])

  const handleSend = useCallback(() => {
    const text = draft.trim()
    if (!text) return
    onSend(text)
    setDraft('')
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
    isTypingRef.current = false
    onTypingStop()
  }, [draft, onSend, onTypingStop])

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }, [handleSend])

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
    }
  }, [])

  const initials = chat.withUser.username.slice(0, 2).toUpperCase()

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.9 }}
      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
      className="flex flex-col w-[280px] rounded-t-2xl glass-card border border-border/50 shadow-2xl overflow-hidden"
      style={{ maxHeight: chat.isMinimized ? 'auto' : '380px' }}
    >
      {/* Header */}
      <div
        className="flex items-center gap-2 px-3 py-2.5 bg-primary/8 border-b border-border/40 cursor-pointer select-none shrink-0"
        onClick={onMinimize}
      >
        <div className="relative shrink-0">
          <Avatar className="w-7 h-7">
            {chat.withUser.avatar && (
              <AvatarImage src={chat.withUser.avatar} alt={chat.withUser.username} />
            )}
            <AvatarFallback className="text-[10px] bg-primary/15 text-primary font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <span className="absolute bottom-0 left-0 w-2 h-2 rounded-full bg-online border border-background" />
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold truncate leading-tight">{chat.withUser.username}</p>
          {chat.isTyping && (
            <p className="text-[10px] text-online leading-tight">typing...</p>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {chat.unreadCount > 0 && chat.isMinimized && (
            <span className="w-4 h-4 rounded-full bg-primary text-primary-foreground text-[9px] font-bold flex items-center justify-center">
              {chat.unreadCount > 9 ? '9+' : chat.unreadCount}
            </span>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onMinimize() }}
            className="text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors"
          >
            {chat.isMinimized ? <ChevronUp className="w-3.5 h-3.5" /> : <Minus className="w-3.5 h-3.5" />}
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onClose() }}
            className="text-muted-foreground hover:text-destructive p-0.5 rounded transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body — hidden when minimized */}
      <AnimatePresence initial={false}>
        {!chat.isMinimized && (
          <motion.div
            key="body"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col flex-1 overflow-hidden"
          >
            {/* Messages */}
            <ScrollArea className="flex-1 px-3 py-2" style={{ height: '260px' }}>
              <div className="flex flex-col gap-1.5">
                {chat.messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-8 text-center">
                    <User className="w-6 h-6 text-muted-foreground/30 mb-1.5" />
                    <p className="text-xs text-muted-foreground">
                      Start a private conversation
                    </p>
                  </div>
                )}
                {chat.messages.map((msg) => (
                  <PrivateBubble
                    key={msg.id}
                    msg={msg}
                    isMine={msg.fromUser.userId === myUserId}
                  />
                ))}
                {chat.isTyping && (
                  <div className="flex gap-1.5 items-center px-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            </ScrollArea>

            {/* Input */}
            <div className="flex items-center gap-1.5 p-2 border-t border-border/40 shrink-0">
              <Input
                value={draft}
                onChange={(e) => handleTyping(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Message..."
                className="h-7 text-xs bg-secondary/50 border-border/50 flex-1"
                maxLength={2000}
              />
              <Button
                size="icon"
                className="h-7 w-7 shrink-0"
                onClick={handleSend}
                disabled={!draft.trim()}
              >
                <Send className="w-3 h-3" />
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
})

// ---- Dock (all open chats) ----
interface PrivateChatDockProps {
  myUserId: string
  onSend: (toUserId: string, content: string) => void
  onTypingStart: (toUserId: string) => void
  onTypingStop: (toUserId: string) => void
}

export function PrivateChatDock({
  myUserId,
  onSend,
  onTypingStart,
  onTypingStop,
}: PrivateChatDockProps) {
  const { privateChats, closePrivateChat, toggleMinimizeChat } = useRoomStore()
  const chatList = Object.values(privateChats)

  if (chatList.length === 0) return null

  return (
    <div
      className="fixed bottom-0 right-4 z-50 flex items-end gap-2 pb-0"
      aria-label="Private chat windows"
    >
      <AnimatePresence mode="popLayout">
        {chatList.map((chat) => (
          <PrivateChatWindow
            key={chat.withUser.userId}
            chat={chat}
            myUserId={myUserId}
            onClose={() => closePrivateChat(chat.withUser.userId)}
            onMinimize={() => toggleMinimizeChat(chat.withUser.userId)}
            onSend={(content) => onSend(chat.withUser.userId, content)}
            onTypingStart={() => onTypingStart(chat.withUser.userId)}
            onTypingStop={() => onTypingStop(chat.withUser.userId)}
          />
        ))}
      </AnimatePresence>
    </div>
  )
}
