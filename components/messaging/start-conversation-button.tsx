'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MessageSquare, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useMessaging } from '@/hooks/use-messaging'
import { useAuthStore } from '@/store/auth-store'
import { cn } from '@/lib/utils'

interface StartConversationButtonProps {
  targetUserId: string
  targetUsername: string
  variant?: 'default' | 'outline' | 'ghost'
  size?: 'default' | 'sm' | 'lg' | 'icon'
  className?: string
}

export function StartConversationButton({
  targetUserId,
  targetUsername,
  variant = 'default',
  size = 'default',
  className,
}: StartConversationButtonProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const { startConversation } = useMessaging()
  const { user, isAuthenticated, isGuest } = useAuthStore()

  // Don't show if not authenticated or is guest
  if (!isAuthenticated || isGuest) {
    return null
  }

  // Don't show for own profile
  if (user?.id === targetUserId) {
    return null
  }

  const handleClick = async () => {
    setLoading(true)
    try {
      const result = await startConversation(targetUserId)
      if (result) {
        router.push(`/messages/${result.conversationId}`)
      }
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      variant={variant}
      size={size}
      onClick={handleClick}
      disabled={loading}
      className={cn('gap-2', className)}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <MessageSquare className="h-4 w-4" />
      )}
      {size !== 'icon' && `Message ${targetUsername}`}
    </Button>
  )
}
