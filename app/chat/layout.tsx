import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Chat - TalkMe',
  description: 'Connect with strangers instantly on TalkMe',
}

export default function ChatLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>
}
