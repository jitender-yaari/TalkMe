'use client'

import { memo } from 'react'
import { motion } from 'framer-motion'
import { X, MessageCircle, UserPlus, Flag, Ban, ExternalLink } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import Link from 'next/link'
import type { RoomMember } from '@/types'

interface RoomUserProfileModalProps {
  member: RoomMember
  isSelf: boolean
  onClose: () => void
  onChat: () => void
  onAddFriend?: () => void
}

const genderColors: Record<string, string> = {
  male: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
  female: 'bg-pink-500/15 text-pink-400 border-pink-500/20',
  other: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
}

export const RoomUserProfileModal = memo(function RoomUserProfileModal({
  member,
  isSelf,
  onClose,
  onChat,
  onAddFriend,
}: RoomUserProfileModalProps) {
  const initials = member.username.slice(0, 2).toUpperCase()

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 10 }}
        transition={{ type: 'spring', stiffness: 380, damping: 28 }}
        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-[300px] glass-card rounded-2xl shadow-2xl overflow-hidden"
      >
        {/* Header strip */}
        <div className="h-14 bg-gradient-to-r from-primary/20 to-accent/20 relative">
          <button
            onClick={onClose}
            className="absolute top-2 right-2 p-1 rounded-full text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Avatar */}
        <div className="px-5 -mt-7 mb-3">
          <div className="relative inline-block">
            <Avatar className="w-14 h-14 border-4 border-background shadow-lg">
              {member.avatar && <AvatarImage src={member.avatar} alt={member.username} />}
              <AvatarFallback className="text-lg font-bold bg-primary/10 text-primary">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="absolute bottom-0 left-0 w-3.5 h-3.5 rounded-full bg-online border-2 border-background">
              <span className="absolute inset-0 rounded-full bg-online animate-ping opacity-60" />
            </span>
          </div>
        </div>

        {/* Info */}
        <div className="px-5 pb-4">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            <h3 className="font-bold text-base leading-tight">{member.username}</h3>
            {member.isGuest && (
              <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 text-muted-foreground">
                Guest
              </Badge>
            )}
          </div>

          {/* Tags */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {member.gender && genderColors[member.gender] && (
              <span className={`text-[11px] px-2 py-0.5 rounded border font-medium ${genderColors[member.gender]}`}>
                {member.gender.charAt(0).toUpperCase() + member.gender.slice(1)}
              </span>
            )}
            {member.country && (
              <span className="text-[11px] px-2 py-0.5 rounded border border-border/50 text-muted-foreground">
                {member.country}
              </span>
            )}
            <span className="text-[11px] px-2 py-0.5 rounded border border-online/30 text-online bg-online/10">
              Online now
            </span>
          </div>

          {/* Actions */}
          {!isSelf && (
            <div className="grid grid-cols-2 gap-2">
              <Button size="sm" className="gap-1.5 col-span-2" onClick={onChat}>
                <MessageCircle className="w-3.5 h-3.5" />
                Private Chat
              </Button>

              {!member.isGuest && onAddFriend && (
                <Button size="sm" variant="outline" className="gap-1.5" onClick={onAddFriend}>
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Friend
                </Button>
              )}

              {!member.isGuest && (
                <Link href={`/users/${member.userId}`} onClick={onClose} className={member.isGuest || !onAddFriend ? 'col-span-2' : ''}>
                  <Button size="sm" variant="outline" className="gap-1.5 w-full">
                    <ExternalLink className="w-3.5 h-3.5" />
                    Full Profile
                  </Button>
                </Link>
              )}
            </div>
          )}

          {isSelf && (
            <p className="text-sm text-muted-foreground text-center">This is you</p>
          )}
        </div>
      </motion.div>
    </>
  )
})
