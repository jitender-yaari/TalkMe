'use client'

import { useState, memo } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import { MessageCircle, UserPlus, UserCheck, UserX, Clock, Globe, User } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { OnlineIndicator } from '@/components/social/online-indicator'
import { cn } from '@/lib/utils'
import type { SocialUser, FriendshipStatus } from '@/types'

interface UserCardProps {
  user: SocialUser
  onMessage: (userId: string) => void
  onFriendAction: (userId: string, status: FriendshipStatus) => Promise<void>
  index?: number
}

export const UserCard = memo(function UserCard({ user, onMessage, onFriendAction, index = 0 }: UserCardProps) {
  const [actionLoading, setActionLoading] = useState(false)

  const lastActiveText = user.isOnline
    ? 'Online now'
    : user.lastSeen
    ? `Active ${formatDistanceToNow(new Date(user.lastSeen), { addSuffix: true })}`
    : 'Recently active'

  const handleFriendAction = async () => {
    setActionLoading(true)
    await onFriendAction(user.id, user.friendshipStatus)
    setActionLoading(false)
  }

  const FriendButton = () => {
    switch (user.friendshipStatus) {
      case 'friends':
        return (
          <Button
            size="sm"
            variant="outline"
            className="flex-1 gap-1.5 border-success/30 text-success hover:bg-success/10 hover:text-success"
            onClick={handleFriendAction}
            disabled={actionLoading}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Friends
          </Button>
        )
      case 'request_sent':
        return (
          <Button
            size="sm"
            variant="outline"
            className="flex-1 gap-1.5 text-muted-foreground"
            disabled
          >
            <Clock className="w-3.5 h-3.5" />
            Requested
          </Button>
        )
      case 'request_received':
        return (
          <Button
            size="sm"
            variant="outline"
            className="flex-1 gap-1.5 border-primary/30 text-primary hover:bg-primary/10"
            onClick={handleFriendAction}
            disabled={actionLoading}
          >
            <UserCheck className="w-3.5 h-3.5" />
            Accept
          </Button>
        )
      default:
        return (
          <Button
            size="sm"
            variant="outline"
            className="flex-1 gap-1.5"
            onClick={handleFriendAction}
            disabled={actionLoading}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add
          </Button>
        )
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.3), duration: 0.3 }}
      className="group glass-card p-4 flex flex-col gap-3 hover:border-primary/30 transition-all duration-200 hover:shadow-lg hover:shadow-primary/5"
    >
      {/* Top: Avatar + Name + Status */}
      <div className="flex items-start gap-3">
        <Link href={`/users/${user.id}`} className="shrink-0">
          <div className="relative">
            <Avatar className="h-14 w-14">
              <AvatarImage src={user.avatar} alt={user.username} />
              <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                {user.username.slice(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <OnlineIndicator isOnline={user.isOnline} size="md" />
          </div>
        </Link>

        <div className="flex-1 min-w-0">
          <Link href={`/users/${user.id}`}>
            <h3 className="font-semibold text-sm hover:text-primary transition-colors truncate leading-tight">
              {user.profile?.nickname || user.username}
            </h3>
          </Link>
          {user.profile?.nickname && (
            <p className="text-xs text-muted-foreground truncate">@{user.username}</p>
          )}

          <div className="flex items-center gap-2 mt-1 flex-wrap">
            {user.profile?.age && (
              <span className="text-xs text-muted-foreground">{user.profile.age}</span>
            )}
            {user.profile?.gender && (
              <span className="text-xs text-muted-foreground capitalize">{user.profile.gender}</span>
            )}
            {(user.profile?.region || user.profile?.country) && (
              <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                <Globe className="w-2.5 h-2.5" />
                {user.profile.region || user.profile.country}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bio */}
      {user.profile?.bio && (
        <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
          {user.profile.bio}
        </p>
      )}

      {/* Interests */}
      {user.profile?.interests && user.profile.interests.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {user.profile.interests.slice(0, 4).map((interest) => (
            <Badge key={interest} variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
              {interest}
            </Badge>
          ))}
          {user.profile.interests.length > 4 && (
            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
              +{user.profile.interests.length - 4}
            </Badge>
          )}
        </div>
      )}

      {/* Last active */}
      <p className={cn(
        'text-[10px] flex items-center gap-1',
        user.isOnline ? 'text-online font-medium' : 'text-muted-foreground'
      )}>
        {user.isOnline && <span className="w-1.5 h-1.5 rounded-full bg-online animate-pulse" />}
        {lastActiveText}
      </p>

      {/* Action buttons */}
      <div className="flex gap-2 mt-auto pt-1">
        <Button
          size="sm"
          className="flex-1 gap-1.5"
          onClick={() => onMessage(user.id)}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          Message
        </Button>
        <FriendButton />
      </div>
    </motion.div>
  )
})
