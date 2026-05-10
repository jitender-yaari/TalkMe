'use client'

import { motion } from 'framer-motion'
import { MessageCircle, Zap, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useChatStore } from '@/store/chat-store'

interface IdleStateProps {
  onStart: () => void
}

export function IdleState({ onStart }: IdleStateProps) {
  const { onlineCount } = useChatStore()

  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md"
      >
        {/* Icon */}
        <motion.div
          whileHover={{ scale: 1.05 }}
          className="w-24 h-24 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-8"
        >
          <MessageCircle className="w-12 h-12 text-primary" />
        </motion.div>

        <h2 className="text-2xl sm:text-3xl font-bold mb-4">
          Ready to Chat?
        </h2>
        
        <p className="text-muted-foreground mb-8 text-pretty">
          Connect with a random stranger instantly. 
          Start a conversation, make new friends, or just have fun!
        </p>

        {/* Online count */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className="flex items-center gap-2 px-4 py-2 rounded-full bg-secondary">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-sm">
              <span className="font-semibold text-foreground">{onlineCount.toLocaleString()}</span>
              <span className="text-muted-foreground"> online now</span>
            </span>
          </div>
        </div>

        <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
          <Button
            size="lg"
            onClick={onStart}
            className="text-lg px-8 py-6 glow-primary group"
          >
            <Zap className="w-5 h-5 mr-2" />
            Start Chatting
          </Button>
        </motion.div>

        <p className="text-xs text-muted-foreground mt-6">
          By clicking Start, you agree to our community guidelines
        </p>
      </motion.div>
    </div>
  )
}
