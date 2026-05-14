'use client'

import { motion } from 'framer-motion'
import { 
  ArrowRight,
  Shield,
  Zap,
} from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { useAuthStore } from '@/store/auth-store'
import { useChatStore } from '@/store/chat-store'

export default function DashboardPage() {
  const { user, isGuest } = useAuthStore()
  const { onlineCount } = useChatStore()

  return (
    <main className="min-h-screen bg-background">
      
      <div className="container mx-auto px-4 pt-24 pb-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <h1 className="text-3xl font-bold mb-2">
            Welcome back, {user?.username || 'Guest'}!
          </h1>
          <p className="text-muted-foreground">
            {isGuest 
              ? 'Create an account to save your chat history and unlock more features.'
              : 'Here\'s what\'s happening with your chats.'
            }
          </p>
        </motion.div>

        {/* Quick Action */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="mb-8"
        >
          <Card className="glass-card overflow-hidden">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold mb-1">Ready for your next chat?</h2>
                  <p className="text-muted-foreground">
                    <span className="font-medium text-foreground">{onlineCount.toLocaleString()}</span> people are online right now
                  </p>
                </div>
                <Link href="/chat">
                  <Button size="lg" className="glow-primary group">
                    <Zap className="w-5 h-5 mr-2" />
                    Start Chatting
                    <ArrowRight className="w-5 h-5 ml-2 transition-transform group-hover:translate-x-1" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="glass-card">
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <Shield className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h2 className="text-lg font-semibold">Admin dashboard</h2>
                    <p className="text-sm text-muted-foreground">
                      Use the live admin console for real metrics, reports, audit logs, and user moderation.
                    </p>
                  </div>
                </div>
                <Link href="/admin">
                  <Button variant="outline" className="gap-2">
                    Open Admin
                    <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </main>
  )
}
