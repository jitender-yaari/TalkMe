'use client'

import { memo } from 'react'
import { motion } from 'framer-motion'
import { Check, CheckCheck, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Message } from '@/types'
import { useAuthStore } from '@/store/auth-store'
import { toast } from 'sonner'

interface ChatMessageProps {
  message: Message
}

function formatTime(date: Date) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(date))
}

export const ChatMessage = memo(function ChatMessage({ message }: ChatMessageProps) {
  const { user } = useAuthStore()
  const isOwn = message.senderId === user?.id
  const isSystem = message.type === 'system'

  const copyMessage = () => {
    navigator.clipboard.writeText(message.content)
    toast.success('Message copied!')
  }

  if (isSystem) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-center my-4"
      >
        <div className="px-4 py-2 rounded-full bg-secondary text-sm text-muted-foreground">
          {message.content}
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
      className={cn(
        'flex group',
        isOwn ? 'justify-end' : 'justify-start'
      )}
    >
      <div
        className={cn(
          'relative max-w-[85%] sm:max-w-[70%] px-4 py-2.5 rounded-2xl',
          isOwn
            ? 'bg-primary text-primary-foreground rounded-tr-md'
            : 'bg-secondary text-secondary-foreground rounded-tl-md'
        )}
      >
        {/* Message content */}
        <p className="text-sm leading-relaxed break-words whitespace-pre-wrap">
          {message.content}
        </p>

        {/* Footer */}
        <div
          className={cn(
            'flex items-center gap-1.5 mt-1',
            isOwn ? 'justify-end' : 'justify-start'
          )}
        >
          <span className={cn(
            'text-[10px]',
            isOwn ? 'text-primary-foreground/70' : 'text-muted-foreground'
          )}>
            {formatTime(message.timestamp)}
          </span>

          {isOwn && (
            <span className="text-primary-foreground/70">
              {message.status === 'sending' && (
                <span className="w-3 h-3 block rounded-full border border-current animate-pulse" />
              )}
              {message.status === 'sent' && (
                <Check className="w-3 h-3" />
              )}
              {(message.status === 'delivered' || message.status === 'read') && (
                <CheckCheck className="w-3 h-3" />
              )}
            </span>
          )}
        </div>

        {/* Copy button */}
        <button
          onClick={copyMessage}
          className={cn(
            'absolute -top-2 opacity-0 group-hover:opacity-100 transition-opacity',
            'p-1.5 rounded-lg bg-background shadow-lg border border-border',
            isOwn ? '-left-10' : '-right-10'
          )}
          aria-label="Copy message"
        >
          <Copy className="w-3 h-3 text-muted-foreground" />
        </button>
      </div>
    </motion.div>
  )
})
