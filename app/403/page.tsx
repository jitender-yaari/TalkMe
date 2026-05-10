'use client'

import Link from 'next/link'
import { motion } from 'framer-motion'
import { ShieldX, ArrowLeft, Home } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/store/auth-store'

export default function ForbiddenPage() {
  const { isAuthenticated } = useAuthStore()

  return (
    <main className="min-h-screen bg-background flex items-center justify-center px-4">
      <div className="text-center max-w-md">
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', duration: 0.5 }}
          className="flex justify-center mb-6"
        >
          <div className="w-24 h-24 rounded-3xl bg-destructive/10 flex items-center justify-center">
            <ShieldX className="w-12 h-12 text-destructive" />
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <p className="text-sm font-semibold text-destructive uppercase tracking-widest mb-2">
            403 — Forbidden
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold mb-3 text-balance">
            Access Denied
          </h1>
          <p className="text-muted-foreground mb-8 text-pretty">
            You don&apos;t have permission to view this page. This area is restricted to administrators only.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button variant="outline" onClick={() => window.history.back()} className="w-full sm:w-auto">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Go Back
            </Button>
            <Link href={isAuthenticated ? '/chat' : '/'} className="w-full sm:w-auto">
              <Button className="w-full glow-primary">
                <Home className="w-4 h-4 mr-2" />
                {isAuthenticated ? 'Go to Chat' : 'Go Home'}
              </Button>
            </Link>
          </div>
        </motion.div>
      </div>
    </main>
  )
}
