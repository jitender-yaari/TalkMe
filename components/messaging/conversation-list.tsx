'use client'

import { useEffect } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import { MessageSquare, Archive, Trash2, MoreHorizontal, Loader2, Inbox } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useMessaging } from '@/hooks/use-messaging'
import { cn } from '@/lib/utils'
import type { Conversation } from '@/types'

interface ConversationItemProps {
  conversation: Conversation
  onArchive: (id: string, archived: boolean) => void
  onDelete: (id: string) => void
}

function ConversationItem({ conversation, onArchive, onDelete }: ConversationItemProps) {
  const { partner, lastMessageAt, lastMessagePreview, unreadCount, isArchived } = conversation

  const timeAgo = lastMessageAt
    ? formatDistanceToNow(new Date(lastMessageAt), { addSuffix: true })
    : 'No messages yet'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -100 }}
      className={cn(
        'group relative flex items-center gap-3 p-4 rounded-xl transition-all cursor-pointer',
        'hover:bg-secondary/50 border border-transparent hover:border-border/50',
        unreadCount > 0 && 'bg-primary/5 border-primary/20'
      )}
    >
      <Link 
        href={`/messages/${conversation.id}`}
        className="flex items-center gap-3 flex-1 min-w-0"
      >
        {/* Avatar */}
        <div className="relative shrink-0">
          <Avatar className="h-12 w-12">
            <AvatarImage src={partner.avatar} alt={partner.username} />
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">
              {partner.username.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          {/* Online indicator - shown via realtime presence */}
          {partner.lastSeen && 
            new Date(partner.lastSeen).getTime() > Date.now() - 5 * 60 * 1000 && (
            <span className="absolute bottom-0 left-0 w-2.5 h-2.5 bg-online rounded-full border-[1.5px] border-background">
              <span className="absolute inset-0 rounded-full bg-online animate-ping opacity-75" />
            </span>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className={cn(
              'font-medium truncate',
              unreadCount > 0 && 'font-semibold'
            )}>
              {partner.username}
            </h3>
            <span className="text-xs text-muted-foreground shrink-0">
              {timeAgo}
            </span>
          </div>
          <p className={cn(
            'text-sm truncate mt-0.5',
            unreadCount > 0 ? 'text-foreground' : 'text-muted-foreground'
          )}>
            {lastMessagePreview || 'Start a conversation...'}
          </p>
        </div>

        {/* Unread badge */}
        {unreadCount > 0 && (
          <div className="shrink-0 min-w-[24px] h-6 px-2 rounded-full bg-primary text-primary-foreground text-xs font-bold flex items-center justify-center">
            {unreadCount > 99 ? '99+' : unreadCount}
          </div>
        )}
      </Link>

      {/* Actions dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="opacity-0 group-hover:opacity-100 transition-opacity h-8 w-8 shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onArchive(conversation.id, !isArchived)}>
            <Archive className="h-4 w-4 mr-2" />
            {isArchived ? 'Unarchive' : 'Archive'}
          </DropdownMenuItem>
          <DropdownMenuItem 
            onClick={() => onDelete(conversation.id)}
            className="text-destructive focus:text-destructive"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </motion.div>
  )
}

export function ConversationList() {
  const {
    conversations,
    conversationsLoading,
    conversationsError,
    hasMoreConversations,
    fetchConversations,
    archiveConversation,
    deleteConversation,
  } = useMessaging()

  useEffect(() => {
    fetchConversations()
  }, [fetchConversations])

  const activeConversations = conversations.filter((c) => !c.isArchived)
  const archivedConversations = conversations.filter((c) => c.isArchived)

  if (conversationsLoading && conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <Loader2 className="h-8 w-8 animate-spin mb-4" />
        <p>Loading conversations...</p>
      </div>
    )
  }

  if (conversationsError) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-destructive mb-4">{conversationsError}</p>
        <Button onClick={() => fetchConversations()} variant="outline">
          Try Again
        </Button>
      </div>
    )
  }

  if (conversations.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
          <Inbox className="h-8 w-8 text-muted-foreground" />
        </div>
        <h3 className="font-semibold text-lg mb-2">No messages yet</h3>
        <p className="text-muted-foreground max-w-sm">
          Start chatting with someone from a stranger chat or visit their profile to send a message.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Active conversations */}
      {activeConversations.length > 0 && (
        <div className="space-y-1">
          <AnimatePresence mode="popLayout">
            {activeConversations.map((conversation) => (
              <ConversationItem
                key={conversation.id}
                conversation={conversation}
                onArchive={archiveConversation}
                onDelete={deleteConversation}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Load more */}
      {hasMoreConversations && (
        <div className="flex justify-center pt-4">
          <Button
            variant="outline"
            onClick={() => fetchConversations(true)}
            disabled={conversationsLoading}
          >
            {conversationsLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Loading...
              </>
            ) : (
              'Load More'
            )}
          </Button>
        </div>
      )}

      {/* Archived section */}
      {archivedConversations.length > 0 && (
        <div className="pt-6 border-t">
          <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center gap-2">
            <Archive className="h-4 w-4" />
            Archived ({archivedConversations.length})
          </h3>
          <div className="space-y-1">
            <AnimatePresence mode="popLayout">
              {archivedConversations.map((conversation) => (
                <ConversationItem
                  key={conversation.id}
                  conversation={conversation}
                  onArchive={archiveConversation}
                  onDelete={deleteConversation}
                />
              ))}
            </AnimatePresence>
          </div>
        </div>
      )}
    </div>
  )
}
