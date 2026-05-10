'use client'

import { memo, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, Users } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { useRoomStore } from '@/store/room-store'
import type { RoomMember } from '@/types'

// ---- Gender badge colors ----
const genderColors: Record<string, string> = {
  male: 'bg-blue-500/15 text-blue-400 border-blue-500/20',
  female: 'bg-pink-500/15 text-pink-400 border-pink-500/20',
  other: 'bg-purple-500/15 text-purple-400 border-purple-500/20',
}

// ---- Single user item (memoized) ----
interface UserItemProps {
  member: RoomMember
  isSelf: boolean
  onChat: (member: RoomMember) => void
}

const UserItem = memo(function UserItem({ member, isSelf, onChat }: UserItemProps) {
  const initials = member.username.slice(0, 2).toUpperCase()

  return (
    <motion.button
      layout
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -12 }}
      whileHover={{ backgroundColor: 'var(--secondary)' }}
      onClick={() => !isSelf && onChat(member)}
      disabled={isSelf}
      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors text-left group disabled:cursor-default"
    >
      {/* Avatar with online dot */}
      <div className="relative shrink-0">
        <Avatar className="h-9 w-9">
          {member.avatar && <AvatarImage src={member.avatar} alt={member.username} loading="lazy" />}
          <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
            {initials}
          </AvatarFallback>
        </Avatar>
        {/* Green dot — left side inside avatar, per spec */}
        <span className="absolute bottom-0 left-0 w-2.5 h-2.5 rounded-full bg-online border-[1.5px] border-background">
          <span className="absolute inset-0 rounded-full bg-online animate-ping opacity-60" />
        </span>
      </div>

      {/* Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-medium truncate leading-tight">
            {member.username}
            {isSelf && <span className="text-muted-foreground font-normal"> (you)</span>}
          </span>
          {member.isGuest && (
            <Badge variant="outline" className="text-[9px] px-1 py-0 h-4 leading-none shrink-0 text-muted-foreground">
              Guest
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
          {member.gender && genderColors[member.gender] && (
            <span className={`text-[10px] px-1.5 py-0.5 rounded border font-medium ${genderColors[member.gender]}`}>
              {member.gender.charAt(0).toUpperCase() + member.gender.slice(1)}
            </span>
          )}
          {member.country && (
            <span className="text-[10px] text-muted-foreground truncate">{member.country}</span>
          )}
        </div>
      </div>

      {/* Hover chat hint */}
      {!isSelf && (
        <span className="text-[10px] text-primary opacity-0 group-hover:opacity-100 transition-opacity shrink-0 font-medium">
          Chat
        </span>
      )}
    </motion.button>
  )
})

// ---- Panel ----
interface RoomUserListProps {
  onChatUser: (member: RoomMember) => void
  className?: string
}

export function RoomUserList({ onChatUser, className }: RoomUserListProps) {
  const { members, myMeta, memberCount, memberSearch, setMemberSearch, isJoined } = useRoomStore()

  const filtered = useMemo(() => {
    if (!memberSearch.trim()) return members
    const q = memberSearch.toLowerCase()
    return members.filter(
      (m) =>
        m.username.toLowerCase().includes(q) ||
        m.country?.toLowerCase().includes(q) ||
        m.gender?.toLowerCase().includes(q)
    )
  }, [members, memberSearch])

  return (
    <div className={`flex flex-col h-full ${className ?? ''}`}>
      {/* Header */}
      <div className="px-4 py-3 border-b border-border/50 shrink-0">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            <span className="font-semibold text-sm">People in Room</span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-online/10 border border-online/20">
            <span className="w-1.5 h-1.5 rounded-full bg-online animate-pulse" />
            <span className="text-[11px] font-semibold text-online">{memberCount}</span>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
          <Input
            placeholder="Search users..."
            value={memberSearch}
            onChange={(e) => setMemberSearch(e.target.value)}
            className="pl-8 h-8 text-sm bg-secondary/50 border-border/50"
          />
        </div>
      </div>

      {/* User list */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {!isJoined ? (
            // Skeleton loading
            <div className="space-y-1">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-3 py-2.5">
                  <Skeleton className="w-9 h-9 rounded-full shrink-0" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3 w-24 rounded" />
                    <Skeleton className="h-2.5 w-16 rounded" />
                  </div>
                </div>
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <Users className="w-8 h-8 text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">
                {memberSearch ? 'No users match your search' : 'No one here yet'}
              </p>
            </div>
          ) : (
            <AnimatePresence mode="popLayout">
              {filtered.map((member) => (
                <UserItem
                  key={member.userId}
                  member={member}
                  isSelf={member.userId === myMeta?.userId}
                  onChat={onChatUser}
                />
              ))}
            </AnimatePresence>
          )}
        </div>
      </ScrollArea>
    </div>
  )
}
