'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { ChatContainer } from '@/components/chat/chat-container'
import { useAuthStore } from '@/store/auth-store'

export default function ChatPage() {
  const router = useRouter()
  const { isAuthenticated, loginAsGuest } = useAuthStore()

  useEffect(() => {
    // Auto-login as guest if not authenticated
    if (!isAuthenticated) {
      loginAsGuest()
    }
  }, [isAuthenticated, loginAsGuest])

  return <ChatContainer />
}
