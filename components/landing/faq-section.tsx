'use client'

import { motion } from 'framer-motion'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'

const faqs = [
  {
    question: 'Is TalkMe free to use?',
    answer: 'Yes, TalkMe is completely free to use. You can chat with strangers without any cost, no hidden fees, and no premium features locked behind a paywall.',
  },
  {
    question: 'Do I need to create an account?',
    answer: 'No account is required to start chatting. You can use TalkMe as a guest immediately. However, creating a free account allows you to save chat history, customize your profile, and access additional features.',
  },
  {
    question: 'Is my identity protected?',
    answer: 'Absolutely. TalkMe is designed with privacy as a priority. We do not collect personal information, and all chats are anonymous. Your IP address and location are never shared with other users.',
  },
  {
    question: 'How does the matching system work?',
    answer: 'Our matching algorithm instantly pairs you with another available user in the queue. The system is optimized for speed, typically connecting you within milliseconds. You can skip to a new partner at any time.',
  },
  {
    question: 'What if I encounter inappropriate behavior?',
    answer: 'You can report any user for inappropriate behavior directly from the chat interface. Our moderation team reviews reports and takes action against violators. You can also block specific users to prevent future matches.',
  },
  {
    question: 'Can I use TalkMe on my phone?',
    answer: 'Yes, TalkMe is fully optimized for mobile devices. You can access it through any mobile browser, and we also offer a PWA (Progressive Web App) that can be installed on your home screen for a native app-like experience.',
  },
  {
    question: 'Are my conversations saved?',
    answer: 'For guest users, conversations are temporary and not saved. If you create an account, you can optionally save your chat history. All data is encrypted and can be deleted at any time from your settings.',
  },
  {
    question: 'How many users are online?',
    answer: 'TalkMe has thousands of users online at any given time. The exact number is displayed in the top bar. Peak hours typically see the highest activity, but there are always users available to chat.',
  },
]

export function FAQSection() {
  return (
    <section id="faq" className="py-24 relative">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-center mb-16"
        >
          <span className="text-primary text-sm font-medium uppercase tracking-wider">
            FAQ
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mt-2 mb-4 text-balance">
            Frequently Asked Questions
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto text-pretty">
            Got questions? We have answers. Find everything you need to know about TalkMe.
          </p>
        </motion.div>

        {/* FAQ Accordion */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="max-w-3xl mx-auto"
        >
          <Accordion type="single" collapsible className="space-y-4">
            {faqs.map((faq, index) => (
              <AccordionItem
                key={index}
                value={`item-${index}`}
                className="glass-card px-6 border-none"
              >
                <AccordionTrigger className="hover:no-underline py-4">
                  <span className="text-left font-medium">{faq.question}</span>
                </AccordionTrigger>
                <AccordionContent className="text-muted-foreground pb-4">
                  {faq.answer}
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </motion.div>
      </div>
    </section>
  )
}
