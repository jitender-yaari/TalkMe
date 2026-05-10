'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowRight, Zap, Users, Shield, Sparkles, LayoutDashboard } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/auth-store'
import { useChatStore } from '@/store/chat-store'

export function HeroSection() {
  const { loginAsGuest, isAuthenticated, user } = useAuthStore()
  const { onlineCount } = useChatStore()

  const handleGuestChat = () => {
    loginAsGuest()
    window.location.href = '/chat'
  }

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
      {/* Background Effects */}
      <div className="absolute inset-0 bg-mesh opacity-50" />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-background" />
      
      {/* Animated Orbs */}
      <motion.div
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.3, 0.5, 0.3],
        }}
        transition={{
          duration: 4,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/20 rounded-full blur-3xl"
      />
      <motion.div
        animate={{
          scale: [1.2, 1, 1.2],
          opacity: [0.3, 0.5, 0.3],
        }}
        transition={{
          duration: 5,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-accent/20 rounded-full blur-3xl"
      />

      <div className="container mx-auto px-4 relative z-10">
        <div className="max-w-4xl mx-auto text-center">
          {/* Badge */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-8"
          >
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">
              {onlineCount.toLocaleString()}+ people online now
            </span>
          </motion.div>

          {/* Heading */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold tracking-tight mb-6 text-balance"
          >
            {isAuthenticated ? (
              <>
                Welcome back,{' '}
                <span className="text-gradient">{user?.username}</span>
              </>
            ) : (
              <>
                Connect with{' '}
                <span className="text-gradient">Strangers</span>
                <br />
                Instantly
              </>
            )}
          </motion.h1>

          {/* Subheading */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="text-lg sm:text-xl text-muted-foreground mb-8 max-w-2xl mx-auto text-pretty"
          >
            {isAuthenticated
              ? "Ready for your next conversation? Jump right in and meet someone new."
              : "The fastest way to meet new people. No signup required. Start chatting in seconds with our lightning-fast matching system."}
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-12"
          >
            {isAuthenticated ? (
              <>
                <Link href="/chat">
                  <Button
                    size="lg"
                    className="w-full sm:w-auto text-lg px-8 py-6 glow-primary group"
                  >
                    <Zap className="w-5 h-5 mr-2" />
                    Start Chatting
                    <ArrowRight className="w-5 h-5 ml-2 transition-transform group-hover:translate-x-1" />
                  </Button>
                </Link>
                <Link href="/dashboard">
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full sm:w-auto text-lg px-8 py-6 glass-card hover:bg-secondary/50"
                  >
                    <LayoutDashboard className="w-5 h-5 mr-2" />
                    My Dashboard
                  </Button>
                </Link>
              </>
            ) : (
              <>
                <Button
                  size="lg"
                  onClick={handleGuestChat}
                  className="w-full sm:w-auto text-lg px-8 py-6 glow-primary group"
                >
                  <Zap className="w-5 h-5 mr-2" />
                  Start Chatting Now
                  <ArrowRight className="w-5 h-5 ml-2 transition-transform group-hover:translate-x-1" />
                </Button>
                <Link href="/signup">
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full sm:w-auto text-lg px-8 py-6 glass-card hover:bg-secondary/50"
                  >
                    Create Free Account
                  </Button>
                </Link>
              </>
            )}
          </motion.div>

          {/* Features Mini */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            className="flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground"
          >
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                <Zap className="w-4 h-4 text-primary" />
              </div>
              <span>Instant Matching</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center">
                <Shield className="w-4 h-4 text-accent" />
              </div>
              <span>100% Anonymous</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-success/10 flex items-center justify-center">
                <Users className="w-4 h-4 text-success" />
              </div>
              <span>No Signup Required</span>
            </div>
          </motion.div>
        </div>

        {/* Chat Preview */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6, duration: 0.6 }}
          className="mt-16 max-w-3xl mx-auto"
        >
          <div className="glass-card p-1 rounded-2xl overflow-hidden shadow-2xl">
            <div className="bg-background rounded-xl overflow-hidden">
              {/* Chat Header */}
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-3 h-3 rounded-full bg-online animate-pulse" />
                  <span className="font-medium">Stranger</span>
                </div>
                <span className="text-xs text-muted-foreground">Connected</span>
              </div>
              
              {/* Chat Messages */}
              <div className="p-4 space-y-4 min-h-[200px]">
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.8 }}
                  className="flex justify-start"
                >
                  <div className="bg-secondary rounded-2xl rounded-tl-md px-4 py-2 max-w-[80%]">
                    <p className="text-sm">Hey there! Nice to meet you</p>
                  </div>
                </motion.div>
                
                <motion.div
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1 }}
                  className="flex justify-end"
                >
                  <div className="bg-primary text-primary-foreground rounded-2xl rounded-tr-md px-4 py-2 max-w-[80%]">
                    <p className="text-sm">Hi! Great to meet you too!</p>
                  </div>
                </motion.div>
                
                <motion.div
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 1.2 }}
                  className="flex justify-start"
                >
                  <div className="bg-secondary rounded-2xl rounded-tl-md px-4 py-2 max-w-[80%]">
                    <p className="text-sm">This is so fast! Connected instantly</p>
                  </div>
                </motion.div>
              </div>

              {/* Chat Input */}
              <div className="p-4 border-t border-border">
                <div className="flex items-center gap-2 bg-secondary rounded-xl px-4 py-3">
                  <span className="text-muted-foreground text-sm">Type a message...</span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
