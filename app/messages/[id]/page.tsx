'use client'

import { useEffect, useRef, useCallback } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { ArrowLeft, MoreVertical, Trash2, Archive, Flag, Loader2 } from 'lucide-react'
import { format, isSameDay } from 'date-fns'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { DirectMessageBubble, DateSeparator, TypingIndicator } from '@/components/messaging/direct-message'
import { MessageInput } from '@/components/messaging/message-input'
import { OnlineIndicator } from '@/components/social/online-indicator'
import { useMessaging } from '@/hooks/use-messaging'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/utils'

export default function ConversationPage() {
  const params = useParams()
  const router = useRouter()
  const conversationId = params.id as string
  
  const messagesContainerRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const isInitialLoadRef = useRef(true)

  const { user } = useAuthStore()
  const {
    currentPartner,
    messages,
    messagesLoading,
    messagesError,
    hasMoreMessages,
    partnerTyping,
    openConversation,
    loadMoreMessages,
    closeConversation,
    sendMessage,
    startTyping,
    stopTyping,
    deleteConversation,
    archiveConversation,
  } = useMessaging()

  // Load conversation on mount
  useEffect(() => {
    if (conversationId) {
      isInitialLoadRef.current = true
      openConversation(conversationId)
    }

    return () => {
      closeConversation()
    }
  }, [conversationId, openConversation, closeConversation])

  // Scroll to bottom on initial load and new messages
  useEffect(() => {
    if (messages.length > 0) {
      if (isInitialLoadRef.current) {
        // Instant scroll on initial load
        bottomRef.current?.scrollIntoView()
        isInitialLoadRef.current = false
      } else {
        // Smooth scroll for new messages
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }, [messages])

  // Infinite scroll for older messages
  const handleScroll = useCallback(() => {
    const container = messagesContainerRef.current
    if (!container || messagesLoading || !hasMoreMessages) return

    if (container.scrollTop < 100) {
      const scrollHeightBefore = container.scrollHeight
      loadMoreMessages().then(() => {
        // Maintain scroll position after loading older messages
        const scrollHeightAfter = container.scrollHeight
        container.scrollTop = scrollHeightAfter - scrollHeightBefore
      })
    }
  }, [messagesLoading, hasMoreMessages, loadMoreMessages])

  const handleDelete = async () => {
    const confirmed = window.confirm('Delete this conversation? This cannot be undone.')
    if (confirmed) {
      await deleteConversation(conversationId)
      router.push('/messages')
    }
  }

  const handleArchive = async () => {
    await archiveConversation(conversationId, true)
    router.push('/messages')
  }

  // Group messages by date
  const groupedMessages = messages.reduce((groups, message, index) => {
    const messageDate = new Date(message.createdAt)
    const prevMessage = index > 0 ? messages[index - 1] : null
    const prevDate = prevMessage ? new Date(prevMessage.createdAt) : null

    const showDateSeparator = !prevDate || !isSameDay(messageDate, prevDate)
    const showAvatar = !prevMessage || 
      prevMessage.senderId !== message.senderId ||
      !prevDate ||
      !isSameDay(messageDate, prevDate)

    groups.push({ message, showDateSeparator, showAvatar, date: messageDate })
    return groups
  }, [] as Array<{ message: typeof messages[0]; showDateSeparator: boolean; showAvatar: boolean; date: Date }>)

  if (messagesLoading && messages.length === 0) {
    return (
      <div className="h-screen flex flex-col bg-background pt-16">
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    )
  }

  if (messagesError && messages.length === 0) {
    return (
      <div className="h-screen flex flex-col bg-background pt-16">
        <div className="flex-1 flex flex-col items-center justify-center p-4">
          <p className="text-destructive mb-4">{messagesError}</p>
          <Button variant="outline" onClick={() => router.push('/messages')}>
            Back to Messages
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-screen flex flex-col bg-background pt-16">
      {/* Header */}
      <header className="sticky top-16 z-40 glass-card border-b">
        <div className="container mx-auto px-4 h-16 flex items-center justify-between gap-4">
          {/* Back button and partner info */}
          <div className="flex items-center gap-3">
            <Link href="/messages">
              <Button variant="ghost" size="icon" className="shrink-0">
                <ArrowLeft className="h-5 w-5" />
              </Button>
            </Link>

            {currentPartner && (
              <div className="flex items-center gap-3">
                <div className="relative shrink-0">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={currentPartner.avatar} alt={currentPartner.username} />
                    <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                      {currentPartner.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  {currentPartner.lastSeen &&
                    new Date(currentPartner.lastSeen).getTime() > Date.now() - 5 * 60 * 1000 && (
                    <OnlineIndicator isOnline size="sm" />
                  )}
                </div>
                <div>
                  <h1 className="font-semibold">{currentPartner.username}</h1>
                  <p className={`text-xs ${currentPartner.lastSeen && new Date(currentPartner.lastSeen).getTime() > Date.now() - 5 * 60 * 1000 ? 'text-online' : 'text-muted-foreground'}`}>
                    {currentPartner.lastSeen && 
                      new Date(currentPartner.lastSeen).getTime() > Date.now() - 5 * 60 * 1000
                        ? 'Online'
                        : currentPartner.lastSeen
                          ? `Last seen ${format(new Date(currentPartner.lastSeen), 'MMM d, h:mm a')}`
                          : 'Offline'
                    }
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon">
                <MoreVertical className="h-5 w-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleArchive}>
                <Archive className="h-4 w-4 mr-2" />
                Archive
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Flag className="h-4 w-4 mr-2" />
                Report
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleDelete} className="text-destructive focus:text-destructive">
                <Trash2 className="h-4 w-4 mr-2" />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Messages */}
      <div 
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto"
      >
        <div className="container mx-auto max-w-3xl px-4 py-4">
          {/* Load more indicator */}
          {hasMoreMessages && (
            <div className="flex justify-center py-4">
              {messagesLoading ? (
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              ) : (
                <Button variant="ghost" size="sm" onClick={loadMoreMessages}>
                  Load older messages
                </Button>
              )}
            </div>
          )}

          {/* Messages list */}
          <div className="space-y-2">
            {groupedMessages.map(({ message, showDateSeparator, showAvatar, date }) => (
              <div key={message.id}>
                {showDateSeparator && <DateSeparator date={date} />}
                <DirectMessageBubble
                  message={message}
                  isOwn={message.senderId === user?.id}
                  showAvatar={showAvatar}
                />
              </div>
            ))}
          </div>

          {/* Typing indicator */}
          <AnimatePresence>
            {partnerTyping && currentPartner && (
              <TypingIndicator username={currentPartner.username} />
            )}
          </AnimatePresence>

          {/* Scroll anchor */}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Input */}
      <div className="sticky bottom-0 glass-card border-t py-4">
        <div className="container mx-auto max-w-3xl px-4">
          <MessageInput
            onSend={sendMessage}
            onTyping={startTyping}
            onStopTyping={stopTyping}
            placeholder={`Message ${currentPartner?.username || ''}...`}
          />
        </div>
      </div>
    </div>
  )
}
