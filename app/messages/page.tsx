'use client'

import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { MessageSquare, Plus } from 'lucide-react'
import { Footer } from '@/components/layout/footer'
import { ConversationList } from '@/components/messaging/conversation-list'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/auth-store'
import { useMessaging } from '@/hooks/use-messaging'
import Link from 'next/link'

export default function MessagesPage() {
  const { isAuthenticated, isGuest } = useAuthStore()
  const { totalUnreadCount, fetchUnreadCount } = useMessaging()

  useEffect(() => {
    if (isAuthenticated && !isGuest) {
      fetchUnreadCount()
    }
  }, [isAuthenticated, isGuest, fetchUnreadCount])

  // Show guest restriction
  if (isGuest) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
          <main className="flex-1 container mx-auto px-4 py-12">
          <div className="max-w-2xl mx-auto text-center py-16">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto mb-6">
              <MessageSquare className="h-10 w-10 text-muted-foreground" />
            </div>
            <h1 className="text-2xl font-bold mb-4">Private Messaging</h1>
            <p className="text-muted-foreground mb-8">
              Create a free account to send private messages and save your conversations.
            </p>
            <div className="flex items-center justify-center gap-4">
              <Link href="/signup">
                <Button size="lg">Create Free Account</Button>
              </Link>
              <Link href="/login">
                <Button size="lg" variant="outline">Sign In</Button>
              </Link>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-3xl mx-auto"
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <MessageSquare className="h-8 w-8 text-primary" />
                Messages
                {totalUnreadCount > 0 && (
                  <span className="text-lg font-normal text-muted-foreground">
                    ({totalUnreadCount} unread)
                  </span>
                )}
              </h1>
              <p className="text-muted-foreground mt-1">
                Your private conversations
              </p>
            </div>

            <Link href="/">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Find People
              </Button>
            </Link>
          </div>

          {/* Conversations */}
          <div className="glass-card rounded-2xl p-6">
            <ConversationList />
          </div>
        </motion.div>
      </main>

      <Footer />
    </div>
  )
}
