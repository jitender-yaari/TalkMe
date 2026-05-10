'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import {
  Users,
  UserCheck,
  UserX,
  MessageCircle,
  Loader2,
  UserPlus,
  Clock,
  Check,
  X,
  ArrowRight,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { OnlineIndicator } from '@/components/social/online-indicator'
import { useSocial } from '@/hooks/use-social'
import { useMessaging } from '@/hooks/use-messaging'
import { useAuthStore } from '@/store/auth-store'
import type { Friend, FriendRequest } from '@/types'

function FriendCard({ friend, onMessage, onRemove }: {
  friend: Friend
  onMessage: (id: string) => void
  onRemove: (id: string) => void
}) {
  const lastActive = friend.isOnline
    ? 'Online'
    : friend.lastSeen
    ? formatDistanceToNow(new Date(friend.lastSeen), { addSuffix: true })
    : 'Recently'

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex items-center gap-4 p-4 rounded-xl hover:bg-secondary/50 transition-colors group"
    >
      <Link href={`/users/${friend.id}`}>
        <div className="relative shrink-0">
          <Avatar className="h-12 w-12">
            <AvatarImage src={friend.avatar} alt={friend.username} />
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">
              {friend.username.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <OnlineIndicator isOnline={friend.isOnline} size="sm" />
        </div>
      </Link>

      <div className="flex-1 min-w-0">
        <Link href={`/users/${friend.id}`}>
          <p className="font-medium hover:text-primary transition-colors truncate">
            {friend.profile?.nickname || friend.username}
          </p>
        </Link>
        <p className={`text-xs truncate ${friend.isOnline ? 'text-online' : 'text-muted-foreground'}`}>
          {friend.isOnline && <span className="inline-flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-online animate-pulse" />{lastActive}</span>}
          {!friend.isOnline && lastActive}
        </p>
        {friend.profile?.interests && friend.profile.interests.length > 0 && (
          <div className="flex gap-1 mt-1">
            {friend.profile.interests.slice(0, 2).map((i) => (
              <Badge key={i} variant="secondary" className="text-[10px] px-1.5 py-0 font-normal">
                {i}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
        <Button size="sm" variant="ghost" className="gap-1.5 h-8" onClick={() => onMessage(friend.id)}>
          <MessageCircle className="w-3.5 h-3.5" />
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="gap-1.5 h-8 text-destructive hover:text-destructive"
          onClick={() => onRemove(friend.id)}
        >
          <UserX className="w-3.5 h-3.5" />
        </Button>
      </div>
    </motion.div>
  )
}

function FriendRequestCard({ request, onAccept, onReject, type }: {
  request: FriendRequest
  onAccept?: (requestId: string, senderId: string) => void
  onReject?: (requestId: string, senderId: string) => void
  type: 'received' | 'sent'
}) {
  const [loading, setLoading] = useState<'accept' | 'reject' | null>(null)

  const handleAccept = async () => {
    if (!onAccept) return
    setLoading('accept')
    await onAccept(request.id, request.user.id)
    setLoading(null)
  }

  const handleReject = async () => {
    if (!onReject) return
    setLoading('reject')
    await onReject(request.id, request.user.id)
    setLoading(null)
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="flex items-center gap-4 p-4 rounded-xl hover:bg-secondary/50 transition-colors"
    >
      <Link href={`/users/${request.user.id}`}>
        <div className="relative shrink-0">
          <Avatar className="h-12 w-12">
            <AvatarImage src={request.user.avatar} alt={request.user.username} />
            <AvatarFallback className="bg-primary/10 text-primary font-semibold">
              {request.user.username.slice(0, 2).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <OnlineIndicator isOnline={request.user.isOnline} size="sm" />
        </div>
      </Link>

      <div className="flex-1 min-w-0">
        <Link href={`/users/${request.user.id}`}>
          <p className="font-medium hover:text-primary transition-colors truncate">
            {request.user.profile?.nickname || request.user.username}
          </p>
        </Link>
        <p className="text-xs text-muted-foreground">
          {type === 'received' ? 'Sent you a friend request' : 'Pending acceptance'}
          {' · '}
          {formatDistanceToNow(new Date(request.createdAt), { addSuffix: true })}
        </p>
      </div>

      {type === 'received' && onAccept && onReject && (
        <div className="flex gap-2">
          <Button
            size="sm"
            onClick={handleAccept}
            disabled={loading !== null}
            className="gap-1.5 h-8"
          >
            {loading === 'accept' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            Accept
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleReject}
            disabled={loading !== null}
            className="h-8"
          >
            {loading === 'reject' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <X className="w-3.5 h-3.5" />}
          </Button>
        </div>
      )}
      {type === 'sent' && (
        <Badge variant="secondary" className="text-xs gap-1">
          <Clock className="w-3 h-3" />
          Pending
        </Badge>
      )}
    </motion.div>
  )
}

export default function FriendsPage() {
  const router = useRouter()
  const { isAuthenticated, isGuest } = useAuthStore()
  const {
    friends,
    friendsLoading,
    friendRequests,
    friendRequestsLoading,
    friendRequestCount,
    fetchFriends,
    fetchFriendRequests,
    acceptFriendRequest,
    rejectFriendRequest,
    removeFriendAction,
  } = useSocial()
  const { startConversation } = useMessaging()

  const [removingId, setRemovingId] = useState<string | null>(null)

  useEffect(() => {
    if (isAuthenticated && !isGuest) {
      fetchFriends()
      fetchFriendRequests()
    }
  }, [isAuthenticated, isGuest])

  if (isGuest) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1 flex flex-col items-center justify-center gap-4 text-center px-4">
          <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center">
            <Users className="w-10 h-10 text-muted-foreground" />
          </div>
          <h1 className="text-2xl font-bold">Friends</h1>
          <p className="text-muted-foreground max-w-sm">
            Create an account to add friends and see who is online.
          </p>
          <div className="flex gap-3">
            <Link href="/signup"><Button size="lg">Sign Up</Button></Link>
            <Link href="/login"><Button size="lg" variant="outline">Login</Button></Link>
          </div>
        </main>
      </div>
    )
  }

  const onlineFriends = friends.filter((f) => f.isOnline)
  const offlineFriends = friends.filter((f) => !f.isOnline)
  const totalRequests = friendRequests.received.length

  const handleMessage = async (targetId: string) => {
    const result = await startConversation(targetId)
    if (result) router.push(`/messages/${result.conversationId}`)
  }

  const handleRemove = async (targetId: string) => {
    setRemovingId(targetId)
    await removeFriendAction(targetId)
    setRemovingId(null)
  }

  const handleAccept = async (requestId: string, senderId: string) => {
    await acceptFriendRequest(requestId, senderId)
    await fetchFriends()
  }

  const handleReject = async (requestId: string, senderId: string) => {
    await rejectFriendRequest(requestId, senderId)
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 pt-20 pb-16">
        <div className="container mx-auto px-4 max-w-3xl">
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <Users className="w-8 h-8 text-primary" />
                Friends
              </h1>
              <p className="text-muted-foreground text-sm mt-1">
                {friends.length} friends · {onlineFriends.length} online
              </p>
            </div>
            <Link href="/">
              <Button size="sm" variant="outline" className="gap-2">
                <UserPlus className="w-4 h-4" />
                Find People
              </Button>
            </Link>
          </div>

          <Tabs defaultValue="friends">
            <TabsList className="mb-6">
              <TabsTrigger value="friends" className="gap-2">
                <UserCheck className="w-4 h-4" />
                Friends
                {friends.length > 0 && (
                  <Badge variant="secondary" className="ml-1 text-xs h-5 px-1.5">
                    {friends.length}
                  </Badge>
                )}
              </TabsTrigger>
              <TabsTrigger value="requests" className="gap-2">
                <Clock className="w-4 h-4" />
                Requests
                {totalRequests > 0 && (
                  <Badge variant="default" className="ml-1 text-xs h-5 px-1.5 bg-primary">
                    {totalRequests}
                  </Badge>
                )}
              </TabsTrigger>
            </TabsList>

            {/* Friends tab */}
            <TabsContent value="friends">
              {friendsLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : friends.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <UserPlus className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="font-semibold text-lg mb-2">No friends yet</h3>
                  <p className="text-muted-foreground text-sm mb-4 max-w-xs">
                    Discover people and send friend requests to grow your network.
                  </p>
                  <Link href="/">
                    <Button size="sm" className="gap-2">
                      Discover People
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="glass-card p-2">
                  {/* Online friends */}
                  {onlineFriends.length > 0 && (
                    <div className="mb-2">
                      <p className="text-xs font-medium text-muted-foreground px-4 py-2 uppercase tracking-wider flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-online animate-pulse" />
                        Online — {onlineFriends.length}
                      </p>
                      <AnimatePresence mode="popLayout">
                        {onlineFriends.map((friend) => (
                          <FriendCard
                            key={friend.id}
                            friend={friend}
                            onMessage={handleMessage}
                            onRemove={handleRemove}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  )}

                  {/* Offline friends */}
                  {offlineFriends.length > 0 && (
                    <div>
                      {onlineFriends.length > 0 && (
                        <p className="text-xs font-medium text-muted-foreground px-4 py-2 uppercase tracking-wider">
                          Offline — {offlineFriends.length}
                        </p>
                      )}
                      <AnimatePresence mode="popLayout">
                        {offlineFriends.map((friend) => (
                          <FriendCard
                            key={friend.id}
                            friend={friend}
                            onMessage={handleMessage}
                            onRemove={handleRemove}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>

            {/* Requests tab */}
            <TabsContent value="requests">
              {friendRequestsLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Received */}
                  {friendRequests.received.length > 0 && (
                    <div className="glass-card p-2">
                      <p className="text-xs font-medium text-muted-foreground px-4 py-2 uppercase tracking-wider">
                        Received — {friendRequests.received.length}
                      </p>
                      <AnimatePresence mode="popLayout">
                        {friendRequests.received.map((req) => (
                          <FriendRequestCard
                            key={req.id}
                            request={req}
                            type="received"
                            onAccept={handleAccept}
                            onReject={handleReject}
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  )}

                  {/* Sent */}
                  {friendRequests.sent.length > 0 && (
                    <div className="glass-card p-2">
                      <p className="text-xs font-medium text-muted-foreground px-4 py-2 uppercase tracking-wider">
                        Sent — {friendRequests.sent.length}
                      </p>
                      <AnimatePresence mode="popLayout">
                        {friendRequests.sent.map((req) => (
                          <FriendRequestCard
                            key={req.id}
                            request={req}
                            type="sent"
                          />
                        ))}
                      </AnimatePresence>
                    </div>
                  )}

                  {friendRequests.received.length === 0 && friendRequests.sent.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                        <Clock className="w-8 h-8 text-muted-foreground" />
                      </div>
                      <h3 className="font-semibold text-lg mb-2">No pending requests</h3>
                      <p className="text-muted-foreground text-sm">
                        Friend requests will appear here.
                      </p>
                    </div>
                  )}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  )
}
