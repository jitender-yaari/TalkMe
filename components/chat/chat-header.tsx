'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { 
  MessageCircle, 
  SkipForward, 
  Square, 
  Volume2, 
  VolumeX,
  Flag,
  MoreVertical,
  Sun,
  Moon,
} from 'lucide-react'
import { useTheme } from 'next-themes'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useChatStore } from '@/store/chat-store'
import type { ChatState } from '@/types'

interface ChatHeaderProps {
  chatState: ChatState
  onNext: () => void
  onStop: () => void
  onReport?: () => void
}

export function ChatHeader({
  chatState,
  onNext,
  onStop,
  onReport,
}: ChatHeaderProps) {
  const { theme, setTheme } = useTheme()
  const { soundEnabled, toggleSound, partnerTyping, onlineCount } = useChatStore()

  const isChatting = chatState === 'chatting' || chatState === 'matched'
  const isSearching = chatState === 'searching'

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      className="glass border-b border-glass-border"
    >
      <div className="flex items-center justify-between px-4 h-16">
        {/* Left section */}
        <div className="flex items-center gap-3">
          <Link href="/" className="flex items-center gap-2">
            <div className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center">
              <MessageCircle className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-xl font-bold text-gradient hidden sm:inline">TalkMe</span>
          </Link>

          {/* Online count */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-secondary text-sm">
            <span className="w-2 h-2 rounded-full bg-online animate-pulse" />
            <span className="text-muted-foreground">
              <span className="font-semibold text-foreground">{onlineCount.toLocaleString()}</span> online
            </span>
          </div>
        </div>

        {/* Center - Connection status */}
        {isChatting && (
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-online animate-pulse" />
            <span className="text-sm font-medium">
              {partnerTyping ? (
                <span className="text-primary">Stranger is typing...</span>
              ) : (
                'Connected with Stranger'
              )}
            </span>
          </div>
        )}

        {isSearching && (
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-warning animate-pulse" />
            <span className="text-sm font-medium text-muted-foreground">
              Searching...
            </span>
          </div>
        )}

        {/* Right section */}
        <div className="flex items-center gap-2">
          {/* Chat controls */}
          {isChatting && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={onNext}
                className="gap-2 text-muted-foreground hover:text-foreground"
              >
                <SkipForward className="w-4 h-4" />
                <span className="hidden sm:inline">Next</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onStop}
                className="gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
              >
                <Square className="w-4 h-4" />
                <span className="hidden sm:inline">Stop</span>
              </Button>
            </>
          )}

          {/* Sound toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSound}
            className="rounded-lg"
          >
            {soundEnabled ? (
              <Volume2 className="w-5 h-5" />
            ) : (
              <VolumeX className="w-5 h-5 text-muted-foreground" />
            )}
          </Button>

          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="rounded-lg"
          >
            <Sun className="h-5 w-5 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-5 w-5 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </Button>

          {/* More options */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-lg">
                <MoreVertical className="w-5 h-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48 glass-card">
              {isChatting && (
                <>
                  <DropdownMenuItem onClick={onReport} className="gap-2 cursor-pointer">
                    <Flag className="w-4 h-4" />
                    Report Stranger
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuItem asChild>
                <Link href="/settings" className="gap-2 cursor-pointer">
                  Settings
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/" className="gap-2 cursor-pointer">
                  Back to Home
                </Link>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </motion.header>
  )
}
