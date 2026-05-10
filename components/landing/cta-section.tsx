'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ArrowRight, Zap } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/auth-store'

export function CTASection() {
  const { loginAsGuest, isAuthenticated } = useAuthStore()

  const handleGuestChat = () => {
    loginAsGuest()
    window.location.href = '/chat'
  }

  return (
    <section className="py-24 relative overflow-hidden">
      {/* Background */}
      <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-transparent to-accent/10" />
      
      {/* Animated elements */}
      <motion.div
        animate={{
          scale: [1, 1.2, 1],
          opacity: [0.2, 0.4, 0.2],
        }}
        transition={{
          duration: 6,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute top-0 left-1/4 w-72 h-72 bg-primary/30 rounded-full blur-3xl"
      />
      <motion.div
        animate={{
          scale: [1.2, 1, 1.2],
          opacity: [0.2, 0.4, 0.2],
        }}
        transition={{
          duration: 7,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute bottom-0 right-1/4 w-72 h-72 bg-accent/30 rounded-full blur-3xl"
      />

      <div className="container mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl mx-auto text-center"
        >
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mb-6 text-balance">
            {isAuthenticated ? 'Jump into a New Conversation' : 'Ready to Meet Someone New?'}
          </h2>
          <p className="text-xl text-muted-foreground mb-8 text-pretty">
            {isAuthenticated
              ? 'Thousands of people are online right now waiting to chat with you.'
              : 'Join thousands of people having meaningful conversations right now. No signup required, start chatting in seconds.'}
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            {isAuthenticated ? (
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
          </div>

          {!isAuthenticated && (
            <p className="mt-6 text-sm text-muted-foreground">
              Free forever. No credit card required.
            </p>
          )}
        </motion.div>
      </div>
    </section>
  )
}
