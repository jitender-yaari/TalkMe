import type { Metadata, Viewport } from 'next'
import { Inter, Geist_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import { ThemeProvider } from '@/components/providers/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { Navbar } from '@/components/layout/navbar'
import './globals.css'

const inter = Inter({ 
  subsets: ['latin'],
  variable: '--font-inter',
})

const geistMono = Geist_Mono({ 
  subsets: ['latin'],
  variable: '--font-geist-mono',
})

export const metadata: Metadata = {
  title: 'TalkMe - Instant Random Chat',
  description: 'Connect with strangers instantly. Fast, anonymous, and secure realtime chat platform.',
  keywords: ['chat', 'random chat', 'anonymous', 'realtime', 'stranger chat', 'omegle alternative'],
  authors: [{ name: 'TalkMe' }],
  openGraph: {
    title: 'TalkMe - Instant Random Chat',
    description: 'Connect with strangers instantly. Fast, anonymous, and secure realtime chat platform.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TalkMe - Instant Random Chat',
    description: 'Connect with strangers instantly. Fast, anonymous, and secure realtime chat platform.',
  },
  manifest: '/manifest.json',
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8f9fc' },
    { media: '(prefers-color-scheme: dark)', color: '#1a1b2e' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en" suppressHydrationWarning className="bg-background">
      <body className={`${inter.variable} ${geistMono.variable} font-sans antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange={false}
        >
          <Navbar />
          {children}
          <Toaster position="top-center" richColors />
        </ThemeProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
