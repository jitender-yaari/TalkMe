'use client'

import { useEffect, useState, use } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import { formatDistanceToNow } from 'date-fns'
import {
  MessageCircle,
  UserPlus,
  UserCheck,
  UserMinus,
  Clock,
  Globe,
  Calendar,
  Users,
  Flag,
  ShieldOff,
  Shield,
  ArrowLeft,
  Loader2,
  CheckCheck,
} from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { OnlineIndicator } from '@/components/social/online-indicator'
import { useSocial } from '@/hooks/use-social'
import { useMessaging } from '@/hooks/use-messaging'
import { useAuthStore } from '@/store/auth-store'
import type { SocialUserDetail } from '@/types'

const REPORT_REASONS = [
  'Spam or advertising',
  'Harassment or bullying',
  'Inappropriate content',
  'Fake profile',
  'Hate speech',
  'Other',
]

export default function UserProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const { user: currentUser, isGuest } = useAuthStore()
  const { fetchUserProfile, sendFriendRequest, acceptFriendRequest, removeFriendAction, blockUser, unblockUser, reportUser } = useSocial()
  const { startConversation } = useMessaging()

  const [profile, setProfile] = useState<SocialUserDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)
  const [showBlockDialog, setShowBlockDialog] = useState(false)
  const [showUnblockDialog, setShowUnblockDialog] = useState(false)
  const [showReportDialog, setShowReportDialog] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [reportDescription, setReportDescription] = useState('')
  const [reportSent, setReportSent] = useState(false)

  const isOwnProfile = currentUser?.id === id

  useEffect(() => {
    if (!id) return
    setLoading(true)
    fetchUserProfile(id).then((data) => {
      setProfile(data)
      setLoading(false)
    })
  }, [id])

  const handleMessage = async () => {
    if (isGuest) { router.push('/login'); return }
    setActionLoading('message')
    const result = await startConversation(id)
    setActionLoading(null)
    if (result) router.push(`/messages/${result.conversationId}`)
  }

  const handleFriendAction = async () => {
    if (isGuest || !profile) { router.push('/login'); return }
    setActionLoading('friend')
    let success = false

    if (profile.friendshipStatus === 'none') {
      success = await sendFriendRequest(id)
      if (success) setProfile((p) => p ? { ...p, friendshipStatus: 'request_sent' } : p)
    } else if (profile.friendshipStatus === 'request_received') {
      success = await sendFriendRequest(id) // auto-accepts
      if (success) setProfile((p) => p ? { ...p, friendshipStatus: 'friends' } : p)
    } else if (profile.friendshipStatus === 'friends') {
      setShowBlockDialog(false) // noop
      success = await removeFriendAction(id)
      if (success) setProfile((p) => p ? { ...p, friendshipStatus: 'none' } : p)
    }

    setActionLoading(null)
  }

  const handleBlock = async () => {
    if (!profile) return
    setActionLoading('block')
    const success = await blockUser(id)
    if (success) {
      setProfile((p) => p ? { ...p, isBlocked: true, friendshipStatus: 'none' } : p)
    }
    setShowBlockDialog(false)
    setActionLoading(null)
  }

  const handleUnblock = async () => {
    if (!profile) return
    setActionLoading('unblock')
    const success = await unblockUser(id)
    if (success) {
      setProfile((p) => p ? { ...p, isBlocked: false } : p)
    }
    setShowUnblockDialog(false)
    setActionLoading(null)
  }

  const handleReport = async () => {
    if (!reportReason) return
    setActionLoading('report')
    const success = await reportUser(id, reportReason, reportDescription)
    if (success) {
      setReportSent(true)
      setTimeout(() => {
        setShowReportDialog(false)
        setReportSent(false)
        setReportReason('')
        setReportDescription('')
      }, 2000)
    }
    setActionLoading(null)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
        </main>
      </div>
    )
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <main className="flex-1 flex flex-col items-center justify-center gap-4">
          <h1 className="text-2xl font-bold">User Not Found</h1>
          <Button variant="outline" onClick={() => router.back()}>Go Back</Button>
        </main>
      </div>
    )
  }

  const lastActiveText = profile.isOnline
    ? 'Online now'
    : profile.lastSeen
    ? `Last seen ${formatDistanceToNow(new Date(profile.lastSeen), { addSuffix: true })}`
    : 'Recently'

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 pt-20 pb-16">
        <div className="container mx-auto px-4 max-w-3xl">
          {/* Back button */}
          <Button
            variant="ghost"
            size="sm"
            className="mb-6 gap-2 text-muted-foreground hover:text-foreground"
            onClick={() => router.back()}
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Button>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
            {/* Profile header card */}
            <div className="glass-card p-6 md:p-8 mb-6">
              <div className="flex flex-col sm:flex-row gap-6 items-start">
                {/* Avatar */}
                <div className="relative shrink-0">
                  <Avatar className="h-24 w-24 md:h-28 md:w-28 ring-2 ring-primary/20">
                    <AvatarImage src={profile.avatar} alt={profile.username} />
                    <AvatarFallback className="bg-primary/10 text-primary font-bold text-3xl">
                      {profile.username.slice(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <OnlineIndicator isOnline={profile.isOnline} size="lg" />
                </div>

                {/* Name + info */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <h1 className="text-2xl font-bold">
                      {profile.profile?.nickname || profile.username}
                    </h1>
                    {profile.friendshipStatus === 'friends' && (
                      <Badge variant="secondary" className="gap-1 text-success border-success/30 bg-success/10">
                        <UserCheck className="w-3 h-3" />
                        Friends
                      </Badge>
                    )}
                  </div>

                  {profile.profile?.nickname && (
                    <p className="text-muted-foreground text-sm mb-2">@{profile.username}</p>
                  )}

                  <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mb-3">
                    {profile.profile?.age && (
                      <span>{profile.profile.age} years old</span>
                    )}
                    {profile.profile?.gender && (
                      <span className="capitalize">{profile.profile.gender}</span>
                    )}
                    {(profile.profile?.region || profile.profile?.country) && (
                      <span className="flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" />
                        {profile.profile.region || profile.profile.country}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
                    <span className={`flex items-center gap-1 ${profile.isOnline ? 'text-online font-medium' : ''}`}>
                      {profile.isOnline && <span className="w-1.5 h-1.5 rounded-full bg-online animate-pulse" />}
                      {lastActiveText}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      Joined {formatDistanceToNow(new Date(profile.createdAt), { addSuffix: true })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      {profile.stats.totalFriends} friends
                    </span>
                    {profile.stats.mutualFriends > 0 && (
                      <span className="flex items-center gap-1 text-primary">
                        <CheckCheck className="w-3.5 h-3.5" />
                        {profile.stats.mutualFriends} mutual
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Blocked banner */}
              {profile.isBlocked && (
                <div className="mt-4 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-sm text-destructive flex items-center gap-2">
                  <ShieldOff className="w-4 h-4 shrink-0" />
                  You have blocked this user. They cannot message you or see your profile.
                </div>
              )}

              {profile.isBlockedBy && (
                <div className="mt-4 p-3 rounded-lg bg-muted border border-border text-sm text-muted-foreground flex items-center gap-2">
                  <Shield className="w-4 h-4 shrink-0" />
                  This user has restricted their interactions.
                </div>
              )}

              {/* Action buttons */}
              {!isOwnProfile && !profile.isBlockedBy && (
                <div className="flex flex-wrap gap-3 mt-6">
                  {/* Message */}
                  <Button
                    onClick={handleMessage}
                    disabled={actionLoading === 'message' || profile.isBlocked}
                    className="gap-2"
                  >
                    {actionLoading === 'message' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <MessageCircle className="w-4 h-4" />
                    )}
                    Message
                  </Button>

                  {/* Friend action */}
                  {!profile.isBlocked && (() => {
                    switch (profile.friendshipStatus) {
                      case 'friends':
                        return (
                          <Button
                            variant="outline"
                            onClick={handleFriendAction}
                            disabled={actionLoading === 'friend'}
                            className="gap-2 border-success/30 text-success hover:bg-success/10 hover:text-success"
                          >
                            {actionLoading === 'friend' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <UserMinus className="w-4 h-4" />
                            )}
                            Remove Friend
                          </Button>
                        )
                      case 'request_sent':
                        return (
                          <Button variant="outline" disabled className="gap-2">
                            <Clock className="w-4 h-4" />
                            Request Sent
                          </Button>
                        )
                      case 'request_received':
                        return (
                          <Button
                            variant="outline"
                            onClick={handleFriendAction}
                            disabled={actionLoading === 'friend'}
                            className="gap-2 border-primary/30 text-primary hover:bg-primary/10"
                          >
                            {actionLoading === 'friend' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <UserCheck className="w-4 h-4" />
                            )}
                            Accept Request
                          </Button>
                        )
                      default:
                        return (
                          <Button
                            variant="outline"
                            onClick={handleFriendAction}
                            disabled={actionLoading === 'friend'}
                            className="gap-2"
                          >
                            {actionLoading === 'friend' ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <UserPlus className="w-4 h-4" />
                            )}
                            Add Friend
                          </Button>
                        )
                    }
                  })()}

                  {/* Block/Unblock */}
                  {profile.isBlocked ? (
                    <Button
                      variant="outline"
                      onClick={() => setShowUnblockDialog(true)}
                      disabled={actionLoading === 'unblock'}
                      className="gap-2"
                    >
                      <Shield className="w-4 h-4" />
                      Unblock
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      onClick={() => setShowBlockDialog(true)}
                      className="gap-2 text-destructive hover:text-destructive border-destructive/30 hover:bg-destructive/10"
                    >
                      <ShieldOff className="w-4 h-4" />
                      Block
                    </Button>
                  )}

                  {/* Report */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setShowReportDialog(true)}
                    className="text-muted-foreground hover:text-destructive"
                    title="Report user"
                  >
                    <Flag className="w-4 h-4" />
                  </Button>
                </div>
              )}
            </div>

            {/* Profile details */}
            <div className="grid md:grid-cols-2 gap-6">
              {/* About */}
              <div className="glass-card p-6">
                <h2 className="font-semibold mb-4">About</h2>

                {profile.profile?.bio ? (
                  <p className="text-sm text-muted-foreground leading-relaxed mb-4">
                    {profile.profile.bio}
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground italic mb-4">No bio yet</p>
                )}

                {profile.profile?.languages && profile.profile.languages.length > 0 && (
                  <div className="mb-3">
                    <p className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wider">Languages</p>
                    <div className="flex flex-wrap gap-1.5">
                      {profile.profile.languages.map((lang) => (
                        <Badge key={lang} variant="outline" className="text-xs">
                          {lang}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Interests */}
              {profile.profile?.interests && profile.profile.interests.length > 0 && (
                <div className="glass-card p-6">
                  <h2 className="font-semibold mb-4">Interests</h2>
                  <div className="flex flex-wrap gap-2">
                    {profile.profile.interests.map((interest) => (
                      <Badge key={interest} variant="secondary" className="text-xs">
                        {interest}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </main>

      {/* Block confirmation dialog */}
      <AlertDialog open={showBlockDialog} onOpenChange={setShowBlockDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Block {profile.username}?</AlertDialogTitle>
            <AlertDialogDescription>
              Blocking this user will remove them from your friends, prevent messages, and hide them from discovery.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleBlock}
              className="bg-destructive hover:bg-destructive/90"
            >
              {actionLoading === 'block' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Block User'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Unblock confirmation dialog */}
      <AlertDialog open={showUnblockDialog} onOpenChange={setShowUnblockDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unblock {profile.username}?</AlertDialogTitle>
            <AlertDialogDescription>
              This user will be able to see your profile and send messages again.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleUnblock}>
              {actionLoading === 'unblock' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Unblock'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Report dialog */}
      <Dialog open={showReportDialog} onOpenChange={setShowReportDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Report {profile.username}</DialogTitle>
            <DialogDescription>
              Help us keep the community safe by reporting inappropriate behavior.
            </DialogDescription>
          </DialogHeader>

          {reportSent ? (
            <div className="py-6 text-center">
              <CheckCheck className="w-10 h-10 text-success mx-auto mb-3" />
              <p className="font-medium">Report submitted</p>
              <p className="text-sm text-muted-foreground">We will review it shortly.</p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Reason</label>
                  <Select value={reportReason} onValueChange={setReportReason}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a reason" />
                    </SelectTrigger>
                    <SelectContent>
                      {REPORT_REASONS.map((r) => (
                        <SelectItem key={r} value={r}>{r}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label className="text-sm font-medium mb-1.5 block">Additional details (optional)</label>
                  <Textarea
                    placeholder="Describe what happened..."
                    value={reportDescription}
                    onChange={(e) => setReportDescription(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setShowReportDialog(false)}>Cancel</Button>
                <Button
                  onClick={handleReport}
                  disabled={!reportReason || actionLoading === 'report'}
                  className="bg-destructive hover:bg-destructive/90"
                >
                  {actionLoading === 'report' ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Submit Report'}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
