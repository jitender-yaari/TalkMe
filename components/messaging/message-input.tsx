'use client'

import { useState, useRef, useEffect, KeyboardEvent } from 'react'
import { motion } from 'framer-motion'
import { Send, Smile, Paperclip } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

interface MessageInputProps {
  onSend: (content: string) => void
  onTyping: () => void
  onStopTyping: () => void
  disabled?: boolean
  placeholder?: string
}

export function MessageInput({
  onSend,
  onTyping,
  onStopTyping,
  disabled = false,
  placeholder = 'Type a message...',
}: MessageInputProps) {
  const [message, setMessage] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const typingRef = useRef(false)

  // Auto-resize textarea
  useEffect(() => {
    const textarea = textareaRef.current
    if (textarea) {
      textarea.style.height = 'auto'
      textarea.style.height = `${Math.min(textarea.scrollHeight, 120)}px`
    }
  }, [message])

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessage(e.target.value)

    // Typing indicator
    if (e.target.value.trim() && !typingRef.current) {
      typingRef.current = true
      onTyping()
    } else if (!e.target.value.trim() && typingRef.current) {
      typingRef.current = false
      onStopTyping()
    }
  }

  const handleSend = () => {
    const trimmed = message.trim()
    if (!trimmed || disabled) return

    onSend(trimmed)
    setMessage('')
    typingRef.current = false
    onStopTyping()

    // Focus textarea after send
    textareaRef.current?.focus()
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  const canSend = message.trim().length > 0 && !disabled

  return (
    <div className="glass-card rounded-2xl p-3 border border-border/50">
      <div className="flex items-end gap-2">
        {/* Textarea */}
        <div className="flex-1 relative">
          <Textarea
            ref={textareaRef}
            value={message}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            disabled={disabled}
            rows={1}
            className={cn(
              'resize-none min-h-[44px] max-h-[120px] py-3 pr-12',
              'bg-transparent border-0 focus-visible:ring-0 focus-visible:ring-offset-0',
              'placeholder:text-muted-foreground/60'
            )}
          />
        </div>

        {/* Send button */}
        <motion.div
          initial={false}
          animate={{ scale: canSend ? 1 : 0.9, opacity: canSend ? 1 : 0.5 }}
        >
          <Button
            size="icon"
            onClick={handleSend}
            disabled={!canSend}
            className={cn(
              'h-11 w-11 rounded-xl shrink-0 transition-all',
              canSend && 'glow-primary'
            )}
          >
            <Send className="h-5 w-5" />
          </Button>
        </motion.div>
      </div>

      {/* Character count */}
      {message.length > 1800 && (
        <div className={cn(
          'text-xs text-right mt-1 pr-14',
          message.length > 2000 ? 'text-destructive' : 'text-muted-foreground'
        )}>
          {message.length}/2000
        </div>
      )}
    </div>
  )
}
