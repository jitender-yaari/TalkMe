import type { Metadata } from 'next'
import { AuthGuard } from '@/components/providers/auth-guard'

export const metadata: Metadata = {
  title: 'Messages - TalkMe',
  description: 'Your private conversations on TalkMe',
}

export default function MessagesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthGuard requireAuth redirectTo="/login">
      {children}
    </AuthGuard>
  )
}
