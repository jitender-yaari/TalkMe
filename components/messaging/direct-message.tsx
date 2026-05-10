'use client'

import { motion } from 'framer-motion'
import { format } from 'date-fns'
import { Check, CheckCheck, AlertCircle, Loader2 } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import type { DirectMessage } from '@/types'

interface DirectMessageProps {
  message: DirectMessage
  isOwn: boolean
  showAvatar?: boolean
}

export function DirectMessageBubble({ message, isOwn, showAvatar = true }: DirectMessageProps) {
  const timestamp = format(new Date(message.createdAt), 'HH:mm')
  const fullDate = format(new Date(message.createdAt), 'PPpp')

  const statusIcon = () => {
    if (!isOwn) return null

    switch (message.status) {
      case 'sending':
        return <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
      case 'error':
        return <AlertCircle className="h-3 w-3 text-destructive" />
      case 'sent':
        return message.readAt 
          ? <CheckCheck className="h-3 w-3 text-primary" />
          : <Check className="h-3 w-3 text-muted-foreground" />
      default:
        return message.readAt 
          ? <CheckCheck className="h-3 w-3 text-primary" />
          : <Check className="h-3 w-3 text-muted-foreground" />
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className={cn(
        'flex items-end gap-2 max-w-[85%]',
        isOwn ? 'ml-auto flex-row-reverse' : 'mr-auto'
      )}
    >
      {/* Avatar */}
      {showAvatar && !isOwn && (
        <Avatar className="h-8 w-8 shrink-0">
          <AvatarImage src={message.sender.avatar} alt={message.sender.username} />
          <AvatarFallback className="text-xs bg-secondary">
            {message.sender.username.slice(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
      )}
      {!showAvatar && !isOwn && <div className="w-8 shrink-0" />}

      {/* Message bubble */}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <div
              className={cn(
                'rounded-2xl px-4 py-2.5 max-w-full break-words',
                isOwn
                  ? 'bg-primary text-primary-foreground rounded-br-md'
                  : 'bg-secondary text-secondary-foreground rounded-bl-md',
                message.status === 'error' && 'opacity-60'
              )}
            >
              {message.type === 'image' ? (
                <img 
                  src={message.content} 
                  alt="Shared image"
                  className="rounded-lg max-w-full max-h-64 object-contain"
                />
              ) : (
                <p className="text-sm whitespace-pre-wrap">{message.content}</p>
              )}

              {/* Timestamp and status */}
              <div className={cn(
                'flex items-center gap-1 mt-1',
                isOwn ? 'justify-end' : 'justify-start'
              )}>
                <span className={cn(
                  'text-[10px]',
                  isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'
                )}>
                  {timestamp}
                </span>
                {statusIcon()}
              </div>
            </div>
          </TooltipTrigger>
          <TooltipContent side={isOwn ? 'left' : 'right'}>
            <p className="text-xs">{fullDate}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    </motion.div>
  )
}

// Date separator component
export function DateSeparator({ date }: { date: Date }) {
  const formattedDate = format(date, 'EEEE, MMMM d, yyyy')

  return (
    <div className="flex items-center gap-4 py-4">
      <div className="flex-1 h-px bg-border" />
      <span className="text-xs text-muted-foreground font-medium">{formattedDate}</span>
      <div className="flex-1 h-px bg-border" />
    </div>
  )
}

// Typing indicator
export function TypingIndicator({ username }: { username: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="flex items-center gap-2 text-sm text-muted-foreground px-4 py-2"
    >
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <motion.span
            key={i}
            className="w-2 h-2 rounded-full bg-muted-foreground/50"
            animate={{ y: [0, -4, 0] }}
            transition={{
              duration: 0.6,
              repeat: Infinity,
              delay: i * 0.15,
            }}
          />
        ))}
      </div>
      <span>{username} is typing...</span>
    </motion.div>
  )
}
