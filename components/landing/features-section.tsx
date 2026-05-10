'use client'

import { motion } from 'framer-motion'
import { 
  Zap, 
  Shield, 
  Globe, 
  MessageSquare, 
  Users, 
  Lock,
  Smartphone,
  Clock,
} from 'lucide-react'

const features = [
  {
    icon: Zap,
    title: 'Lightning Fast',
    description: 'Connect with strangers in milliseconds. Our optimized matching system ensures zero waiting time.',
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
  {
    icon: Shield,
    title: '100% Anonymous',
    description: 'No personal information required. Chat freely without revealing your identity.',
    color: 'text-accent',
    bgColor: 'bg-accent/10',
  },
  {
    icon: Globe,
    title: 'Global Network',
    description: 'Connect with people from around the world. Expand your horizons and meet diverse individuals.',
    color: 'text-success',
    bgColor: 'bg-success/10',
  },
  {
    icon: MessageSquare,
    title: 'Realtime Chat',
    description: 'Experience ultra-smooth messaging with instant delivery and typing indicators.',
    color: 'text-primary',
    bgColor: 'bg-primary/10',
  },
  {
    icon: Users,
    title: 'No Signup Required',
    description: 'Start chatting immediately as a guest. Create an account only if you want to save your history.',
    color: 'text-warning',
    bgColor: 'bg-warning/10',
  },
  {
    icon: Lock,
    title: 'Secure & Private',
    description: 'End-to-end encryption and secure connections. Your conversations stay private.',
    color: 'text-accent',
    bgColor: 'bg-accent/10',
  },
  {
    icon: Smartphone,
    title: 'Mobile Optimized',
    description: 'Perfect experience on any device. Responsive design that works flawlessly on phones and tablets.',
    color: 'text-success',
    bgColor: 'bg-success/10',
  },
  {
    icon: Clock,
    title: 'Available 24/7',
    description: 'Someone is always online. Connect with strangers any time, day or night.',
    color: 'text-warning',
    bgColor: 'bg-warning/10',
  },
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5 },
  },
}

export function FeaturesSection() {
  return (
    <section id="features" className="py-24 relative">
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
            Features
          </span>
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold mt-2 mb-4 text-balance">
            Why Choose TalkMe?
          </h2>
          <p className="text-muted-foreground text-lg max-w-2xl mx-auto text-pretty">
            Built for speed, privacy, and meaningful connections. 
            Experience the next generation of random chat.
          </p>
        </motion.div>

        {/* Features Grid */}
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {features.map((feature, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              whileHover={{ y: -5, transition: { duration: 0.2 } }}
              className="glass-card p-6 group cursor-default"
            >
              <div className={`w-12 h-12 rounded-xl ${feature.bgColor} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                <feature.icon className={`w-6 h-6 ${feature.color}`} />
              </div>
              <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {feature.description}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  )
}
