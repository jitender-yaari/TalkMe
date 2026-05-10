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
import { Send, ArrowDown } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { useRoomStore } from '@/store/room-store'
import { cn } from '@/lib/utils'
import type { RoomMessage, RoomMember } from '@/types'
import { format, isToday, isYesterday } from 'date-fns'

// ---- Timestamp label ----
function formatTime(date: Date): string {
  if (isToday(date)) return format(date, 'HH:mm')
  if (isYesterday(date)) return `Yesterday ${format(date, 'HH:mm')}`
  return format(date, 'MMM d, HH:mm')
}

// ---- Single room message ----
interface RoomMsgBubbleProps {
  msg: RoomMessage
  isMine: boolean
  onClickUser: (member: RoomMember) => void
}

const RoomMsgBubble = memo(function RoomMsgBubble({ msg, isMine, onClickUser }: RoomMsgBubbleProps) {
  // System / join / leave messages
  if (msg.type !== 'text') {
    return (
      <div className="flex justify-center my-1">
        <span className="text-[11px] text-muted-foreground bg-secondary/60 px-3 py-0.5 rounded-full">
          {msg.content}
        </span>
      </div>
    )
  }

  const initials = msg.user.username.slice(0, 2).toUpperCase()
  const ts = formatTime(new Date(msg.createdAt))

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn('flex gap-2.5 items-end group', isMine ? 'flex-row-reverse' : 'flex-row')}
    >
      {/* Avatar */}
      {!isMine && (
        <button
          onClick={() => onClickUser(msg.user)}
          className="shrink-0 mb-0.5 rounded-full focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <div className="relative">
            <Avatar className="w-7 h-7">
              {msg.user.avatar && (
                <AvatarImage src={msg.user.avatar} alt={msg.user.username} loading="lazy" />
              )}
              <AvatarFallback className="text-[10px] bg-primary/10 text-primary font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="absolute bottom-0 left-0 w-2 h-2 rounded-full bg-online border border-background" />
          </div>
        </button>
      )}

      {/* Content */}
      <div className={cn('flex flex-col gap-0.5 max-w-[72%]', isMine ? 'items-end' : 'items-start')}>
        {!isMine && (
          <button
            onClick={() => onClickUser(msg.user)}
            className="text-[11px] font-semibold text-primary hover:underline leading-tight text-left"
          >
            {msg.user.username}
            {msg.user.isGuest && (
              <span className="ml-1 font-normal text-muted-foreground">(guest)</span>
            )}
          </button>
        )}
        <div
          className={cn(
            'px-3 py-2 rounded-2xl text-sm leading-relaxed break-words',
            isMine
              ? 'bg-primary text-primary-foreground rounded-br-sm'
              : 'bg-card text-card-foreground border border-border/40 rounded-bl-sm'
          )}
        >
          {msg.content}
        </div>
        <span className="text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
          {ts}
        </span>
      </div>
    </motion.div>
  )
})

// ---- Typing indicator bar ----
function TypingBar({ typingUsers }: { typingUsers: Record<string, string> }) {
  const names = Object.values(typingUsers)
  if (names.length === 0) return null

  const label =
    names.length === 1
      ? `${names[0]} is typing...`
      : names.length === 2
      ? `${names[0]} and ${names[1]} are typing...`
      : `${names[0]} and ${names.length - 1} others are typing...`

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      className="flex items-center gap-2 px-4 py-1"
    >
      <div className="flex gap-1">
        {[0, 150, 300].map((delay, i) => (
          <span
            key={i}
            className="w-1.5 h-1.5 rounded-full bg-muted-foreground animate-bounce"
            style={{ animationDelay: `${delay}ms` }}
          />
        ))}
      </div>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </motion.div>
  )
}

// ---- Main chat area ----
interface RoomChatAreaProps {
  onClickUser: (member: RoomMember) => void
  onSendMessage: (content: string) => void
  onTypingStart: () => void
  onTypingStop: () => void
}

export function RoomChatArea({
  onClickUser,
  onSendMessage,
  onTypingStart,
  onTypingStop,
}: RoomChatAreaProps) {
  const { roomMessages, typingUsers, myMeta, isJoined } = useRoomStore()
  const [draft, setDraft] = useState('')
  const [showScrollBtn, setShowScrollBtn] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const typingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isTypingRef = useRef(false)
  const wasAtBottomRef = useRef(true)

  // Auto-scroll to bottom on new messages (only if already at bottom)
  useEffect(() => {
    if (wasAtBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [roomMessages.length])

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    const distFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    wasAtBottomRef.current = distFromBottom < 80
    setShowScrollBtn(distFromBottom > 150)
  }, [])

  const scrollToBottom = useCallback(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    setShowScrollBtn(false)
    wasAtBottomRef.current = true
  }, [])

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
    if (!text || !isJoined) return
    onSendMessage(text)
    setDraft('')
    if (typingTimerRef.current) clearTimeout(typingTimerRef.current)
    isTypingRef.current = false
    onTypingStop()
    wasAtBottomRef.current = true
    setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50)
  }, [draft, isJoined, onSendMessage, onTypingStop])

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

  return (
    <div className="flex flex-col h-full relative">
      {/* Messages area */}
      <div
        className="flex-1 overflow-y-auto px-4 py-3 space-y-2"
        onScroll={handleScroll}
        ref={scrollRef}
      >
        {roomMessages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-center py-12">
            <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
              <Send className="w-6 h-6 text-primary" />
            </div>
            <p className="text-base font-semibold mb-1">Room is open</p>
            <p className="text-sm text-muted-foreground text-pretty max-w-xs">
              Be the first to say hello! Click any user on the right to start a private chat.
            </p>
          </div>
        )}

        {roomMessages.map((msg) => (
          <RoomMsgBubble
            key={msg.id}
            msg={msg}
            isMine={msg.user.userId === myMeta?.userId}
            onClickUser={onClickUser}
          />
        ))}

        <AnimatePresence>
          {Object.keys(typingUsers).length > 0 && (
            <TypingBar typingUsers={typingUsers} />
          )}
        </AnimatePresence>

        <div ref={bottomRef} />
      </div>

      {/* Scroll to bottom button */}
      <AnimatePresence>
        {showScrollBtn && (
          <motion.button
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={scrollToBottom}
            className="absolute bottom-16 right-4 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-lg z-10"
          >
            <ArrowDown className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Input bar */}
      <div className="shrink-0 border-t border-border/50 p-3 bg-background/50 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <Input
            value={draft}
            onChange={(e) => handleTyping(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={isJoined ? 'Say something to everyone...' : 'Join the room to chat...'}
            disabled={!isJoined}
            className="flex-1 h-10 bg-secondary/50 border-border/50"
            maxLength={1000}
          />
          <Button
            size="icon"
            className="h-10 w-10 shrink-0 glow-primary"
            onClick={handleSend}
            disabled={!draft.trim() || !isJoined}
          >
            <Send className="w-4 h-4" />
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1 text-right">
          {draft.length}/1000
        </p>
      </div>
    </div>
  )
}
