'use client'

import { motion } from 'framer-motion'
import { User, Sparkles } from 'lucide-react'

export function MatchFoundState() {
  return (
    <div className="flex-1 flex flex-col items-center justify-center p-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.5 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ type: 'spring', stiffness: 300, damping: 20 }}
        className="text-center"
      >
        {/* Success animation */}
        <div className="relative mb-8">
          {/* Burst effect */}
          {[...Array(8)].map((_, i) => (
            <motion.div
              key={i}
              initial={{ scale: 0, opacity: 1 }}
              animate={{ scale: 2, opacity: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="absolute inset-0 w-32 h-32 mx-auto rounded-full border-2 border-primary"
              style={{
                transform: `rotate(${i * 45}deg)`,
              }}
            />
          ))}
          
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 15, delay: 0.2 }}
            className="relative w-32 h-32 mx-auto rounded-full bg-primary flex items-center justify-center glow-primary"
          >
            <User className="w-14 h-14 text-primary-foreground" />
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-center justify-center gap-2 mb-2">
            <Sparkles className="w-5 h-5 text-primary" />
            <h2 className="text-2xl font-bold text-gradient">Match Found!</h2>
            <Sparkles className="w-5 h-5 text-primary" />
          </div>
          
          <p className="text-muted-foreground">
            You are now connected with a stranger
          </p>
        </motion.div>
      </motion.div>
    </div>
  )
}
