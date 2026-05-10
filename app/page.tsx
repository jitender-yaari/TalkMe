'use client'

import { useAuthStore } from '@/store/auth-store'
import { Footer } from '@/components/layout/footer'
import { AuthenticatedHome } from '@/components/landing/authenticated-home'
import { HeroSection } from '@/components/landing/hero-section'
import { FeaturesSection } from '@/components/landing/features-section'
import { HowItWorksSection } from '@/components/landing/how-it-works-section'
import { FAQSection } from '@/components/landing/faq-section'
import { CTASection } from '@/components/landing/cta-section'

export default function HomePage() {
  const { isAuthenticated } = useAuthStore()

  return (
    <main className="min-h-screen">
      {isAuthenticated ? (
        <>
          <AuthenticatedHome />
          <Footer />
        </>
      ) : (
        <>
          <HeroSection />
          <FeaturesSection />
          <HowItWorksSection />
          <FAQSection />
          <CTASection />
          <Footer />
        </>
      )}
    </main>
  )
}
