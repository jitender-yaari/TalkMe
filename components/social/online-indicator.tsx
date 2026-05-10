'use client'

import { cn } from '@/lib/utils'

interface OnlineIndicatorProps {
  isOnline: boolean
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function OnlineIndicator({ isOnline, size = 'sm', className }: OnlineIndicatorProps) {
  if (!isOnline) return null

  const sizeClasses = {
    sm: 'w-2.5 h-2.5 border-[1.5px]',
    md: 'w-3.5 h-3.5 border-2',
    lg: 'w-4 h-4 border-2',
  }

  return (
    <span
      className={cn(
        'absolute bottom-0 left-0 rounded-full bg-online border-background',
        sizeClasses[size],
        className
      )}
      aria-label="Online"
    >
      <span className="absolute inset-0 rounded-full bg-online animate-ping opacity-75" />
    </span>
  )
}
