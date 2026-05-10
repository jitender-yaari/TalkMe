'use client'

import { DiscoverUsers } from '@/components/social/discover-users'
import { useAuthStore } from '@/store/auth-store'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

export function AuthenticatedHome() {
  const { isGuest } = useAuthStore()

  if (isGuest) {
    return (
      <section className="min-h-screen pt-24 pb-16 flex flex-col items-center justify-center text-center px-4">
        <h1 className="text-3xl font-bold mb-4 text-balance">You are browsing as a guest</h1>
        <p className="text-muted-foreground max-w-md mb-8 text-pretty">
          Create a free account to discover people, add friends, and send private messages.
        </p>
        <div className="flex gap-3">
          <Link href="/signup">
            <Button size="lg" className="glow-primary">Create Free Account</Button>
          </Link>
          <Link href="/chat">
            <Button size="lg" variant="outline">Random Chat</Button>
          </Link>
        </div>
      </section>
    )
  }

  return <DiscoverUsers />
}
