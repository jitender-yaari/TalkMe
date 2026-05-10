'use client'

import { motion } from 'framer-motion'
import { 
  MessageCircle, 
  Users, 
  Clock, 
  TrendingUp,
  ArrowRight,
  Zap
} from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuthStore } from '@/store/auth-store'
import { useChatStore } from '@/store/chat-store'

const stats = [
  { label: 'Total Chats', value: '24', icon: MessageCircle, change: '+12%' },
  { label: 'Friends Made', value: '8', icon: Users, change: '+3' },
  { label: 'Time Chatting', value: '4.5h', icon: Clock, change: '+1.2h' },
  { label: 'Streak Days', value: '7', icon: TrendingUp, change: 'Active' },
]

const recentChats = [
  { id: 1, with: 'Stranger', date: 'Today', duration: '15 min', messages: 42 },
  { id: 2, with: 'Stranger', date: 'Today', duration: '8 min', messages: 23 },
  { id: 3, with: 'Stranger', date: 'Yesterday', duration: '25 min', messages: 67 },
  { id: 4, with: 'Stranger', date: 'Yesterday', duration: '12 min', messages: 31 },
]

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

        {/* Stats Grid */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
        >
          {stats.map((stat, index) => (
            <Card key={index} className="glass-card">
              <CardContent className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                    <stat.icon className="w-5 h-5 text-primary" />
                  </div>
                  <span className="text-xs font-medium text-success bg-success/10 px-2 py-1 rounded-full">
                    {stat.change}
                  </span>
                </div>
                <div>
                  <p className="text-2xl font-bold">{stat.value}</p>
                  <p className="text-sm text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        {/* Recent Chats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-primary" />
                Recent Chats
              </CardTitle>
            </CardHeader>
            <CardContent>
              {isGuest ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground mb-4">
                    Create an account to save your chat history
                  </p>
                  <Link href="/signup">
                    <Button variant="outline">Create Account</Button>
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentChats.map((chat) => (
                    <div
                      key={chat.id}
                      className="flex items-center justify-between p-4 rounded-xl bg-secondary/50 hover:bg-secondary transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
                          <Users className="w-5 h-5 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium">{chat.with}</p>
                          <p className="text-sm text-muted-foreground">
                            {chat.date} - {chat.duration}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium">{chat.messages}</p>
                        <p className="text-sm text-muted-foreground">messages</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </main>
  )
}
