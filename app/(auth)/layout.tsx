import type { Metadata } from 'next'
import { AuthGuard } from '@/components/providers/auth-guard'

export const metadata: Metadata = {
  title: 'TalkMe - Authentication',
  description: 'Sign in or create an account to start chatting',
}

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <AuthGuard redirectIfAuthenticated redirectTo="/">
      {children}
    </AuthGuard>
  )
}
