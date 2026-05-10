'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Globe,
  LogIn,
  LogOut,
  Users,
  ChevronRight,
  Menu,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { RoomChatArea } from '@/components/room/room-chat-area'
import { RoomUserList } from '@/components/room/room-user-list'
import { PrivateChatDock } from '@/components/room/private-chat-dock'
import { RoomUserProfileModal } from '@/components/room/room-user-profile-modal'
import { useRoom } from '@/hooks/use-room'
import { useRoomStore } from '@/store/room-store'
import { useAuthStore } from '@/store/auth-store'
import type { RoomMember } from '@/types'

export default function TalkToStrangersPage() {
  const { user, isGuest } = useAuthStore()
  const {
    isJoined,
    isConnecting,
    myMeta,
    memberCount,
    roomName,
  } = useRoomStore()

  const {
    connect,
    joinRoom,
    leaveRoom,
    sendRoomMessage,
    sendTyping,
    sendStopTyping,
    openPrivateChat,
    sendPrivateMessage,
    sendPrivateTypingStart,
    sendPrivateTypingStop,
  } = useRoom()

  // Profile modal state
  const [profileUser, setProfileUser] = useState<RoomMember | null>(null)
  // Mobile user drawer
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)

  // Connect socket on mount
  useEffect(() => {
    connect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Auto-join room once connected
  const hasJoinedRef = useRef(false)
  const handleJoin = useCallback(() => {
    if (hasJoinedRef.current || isJoined) return
    hasJoinedRef.current = true
    joinRoom({
      displayName: user?.username,
      avatar: user?.avatar,
      roomName: 'global',
    })
  }, [joinRoom, user, isJoined])

  useEffect(() => {
    // Small delay so socket can connect first
    const timer = setTimeout(() => {
      if (!isJoined && !isConnecting) handleJoin()
    }, 600)
    return () => clearTimeout(timer)
  }, [isJoined, isConnecting, handleJoin])

  // Clicking a room user — open profile modal
  const handleClickUser = useCallback((member: RoomMember) => {
    setProfileUser(member)
    setMobileDrawerOpen(false)
  }, [])

  // Opening private chat from profile modal
  const handleStartPrivateChat = useCallback((member: RoomMember) => {
    openPrivateChat(member)
    setProfileUser(null)
  }, [openPrivateChat])

  const initials = myMeta?.username?.slice(0, 2).toUpperCase() || 'ME'

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background pt-16">
      {/* ==================== TOP BAR ==================== */}
      <header className="shrink-0 h-14 glass border-b border-border/50 flex items-center px-4 gap-3 z-30">
        {/* Room icon */}
        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <Globe className="w-4 h-4 text-primary" />
        </div>

        <div className="flex-1 min-w-0">
          <h1 className="font-bold text-sm leading-tight truncate">Talk To Strangers</h1>
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-online animate-pulse" />
            <span className="text-[11px] text-muted-foreground">
              {isJoined
                ? `${memberCount} people in room`
                : isConnecting
                ? 'Connecting...'
                : 'Not joined'}
            </span>
          </div>
        </div>

        {/* My avatar */}
        {myMeta && (
          <div className="relative shrink-0 hidden sm:block">
            <Avatar className="w-8 h-8">
              {myMeta.avatar && <AvatarImage src={myMeta.avatar} alt={myMeta.username} />}
              <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
                {initials}
              </AvatarFallback>
            </Avatar>
            <span className="absolute bottom-0 left-0 w-2 h-2 rounded-full bg-online border border-background" />
          </div>
        )}

        {/* Join / Leave */}
        {isJoined ? (
          <Button
            size="sm"
            variant="outline"
            className="gap-1.5 shrink-0 text-destructive border-destructive/30 hover:bg-destructive/10"
            onClick={() => { leaveRoom(); hasJoinedRef.current = false }}
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Leave</span>
          </Button>
        ) : (
          <Button
            size="sm"
            className="gap-1.5 shrink-0 glow-primary"
            onClick={handleJoin}
            disabled={isConnecting}
          >
            <LogIn className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Join Room</span>
          </Button>
        )}

        {/* Mobile user list toggle */}
        <Sheet open={mobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden shrink-0">
              <Users className="w-5 h-5" />
              {memberCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-online text-[8px] text-white font-bold flex items-center justify-center">
                  {memberCount > 99 ? '99+' : memberCount}
                </span>
              )}
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-72 p-0 flex flex-col">
            <RoomUserList onChatUser={handleClickUser} className="h-full" />
          </SheetContent>
        </Sheet>
      </header>

      {/* ==================== BODY ==================== */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left sidebar (placeholder for future features — info panel) */}
        <aside className="hidden lg:flex flex-col w-64 border-r border-border/40 shrink-0 glass/50">
          <div className="p-4 border-b border-border/40">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Room Info
            </h2>
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Room</span>
                <span className="font-medium capitalize">{roomName}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Online</span>
                <span className="flex items-center gap-1.5 font-medium text-online">
                  <span className="w-1.5 h-1.5 rounded-full bg-online animate-pulse" />
                  {memberCount}
                </span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">You</span>
                <span className="font-medium truncate max-w-[120px]">{myMeta?.username || '—'}</span>
              </div>
            </div>
          </div>

          <div className="p-4">
            <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Tips
            </h2>
            <ul className="space-y-2 text-xs text-muted-foreground">
              <li className="flex items-start gap-2">
                <ChevronRight className="w-3 h-3 mt-0.5 text-primary shrink-0" />
                Click any user to open their profile
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-3 h-3 mt-0.5 text-primary shrink-0" />
                Start private popup chats with multiple people at once
              </li>
              <li className="flex items-start gap-2">
                <ChevronRight className="w-3 h-3 mt-0.5 text-primary shrink-0" />
                Messages in the room are visible to everyone
              </li>
            </ul>
          </div>
        </aside>

        {/* Center — main room chat */}
        <main className="flex-1 flex flex-col overflow-hidden">
          <RoomChatArea
            onClickUser={handleClickUser}
            onSendMessage={sendRoomMessage}
            onTypingStart={sendTyping}
            onTypingStop={sendStopTyping}
          />
        </main>

        {/* Right — user list (desktop) */}
        <aside className="hidden md:flex flex-col w-64 border-l border-border/40 shrink-0 glass/50">
          <RoomUserList onChatUser={handleClickUser} className="h-full" />
        </aside>
      </div>

      {/* ==================== PRIVATE CHAT DOCK ==================== */}
      {myMeta && (
        <PrivateChatDock
          myUserId={myMeta.userId}
          onSend={sendPrivateMessage}
          onTypingStart={sendPrivateTypingStart}
          onTypingStop={sendPrivateTypingStop}
        />
      )}

      {/* ==================== PROFILE MODAL ==================== */}
      <AnimatePresence>
        {profileUser && (
          <RoomUserProfileModal
            member={profileUser}
            isSelf={profileUser.userId === myMeta?.userId}
            onClose={() => setProfileUser(null)}
            onChat={() => handleStartPrivateChat(profileUser)}
            onAddFriend={
              !profileUser.isGuest && !isGuest
                ? () => {
                    // Trigger friend request via social hook — future integration
                    setProfileUser(null)
                  }
                : undefined
            }
          />
        )}
      </AnimatePresence>
    </div>
  )
}
