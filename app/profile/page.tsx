'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { User, Mail, Calendar, MessageCircle, Users, Clock, Settings, Save } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ProfileImageUpload } from '@/components/profile/profile-image-upload'
import { useAuthStore } from '@/store/auth-store'

export default function ProfilePage() {
  const { user, isGuest, updatePhotos } = useAuthStore()
  const [photos, setPhotos] = useState<string[]>(user?.photos ?? [])
  const [saved, setSaved] = useState(false)

  const stats = [
    { label: 'Total Chats', value: '24', icon: MessageCircle },
    { label: 'Friends Made', value: '8', icon: Users },
    { label: 'Time Online', value: '12h', icon: Clock },
  ]

  const handleSavePhotos = () => {
    updatePhotos(photos)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const hasPhotoChanges =
    JSON.stringify(photos) !== JSON.stringify(user?.photos ?? [])

  return (
    <main className="min-h-screen bg-background">

      <div className="container mx-auto px-4 pt-24 pb-12 max-w-3xl">

        {/* Profile Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <Card className="glass-card overflow-hidden">
            <div className="h-32 bg-gradient-to-r from-primary/20 via-accent/20 to-primary/20" />
            <CardContent className="relative pt-0">
              <div className="flex flex-col sm:flex-row items-center gap-4 -mt-16 sm:-mt-12">
                {/* Avatar — uses first photo if available */}
                <div className="w-24 h-24 rounded-2xl bg-primary flex items-center justify-center border-4 border-background shadow-xl overflow-hidden shrink-0">
                  {photos[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={photos[0]}
                      alt="Profile avatar"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-12 h-12 text-primary-foreground" />
                  )}
                </div>
                <div className="text-center sm:text-left flex-1">
                  <h1 className="text-2xl font-bold">{user?.username || 'Guest'}</h1>
                  <p className="text-muted-foreground">
                    {isGuest ? 'Guest Account' : user?.email}
                  </p>
                  {user?.role && user.role !== 'user' && (
                    <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/15 text-primary">
                      {user.role}
                    </span>
                  )}
                </div>
                <Link href="/settings">
                  <Button variant="outline" className="gap-2">
                    <Settings className="w-4 h-4" />
                    Edit Profile
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Stats */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-3 gap-4 mb-8"
        >
          {stats.map((stat, index) => (
            <Card key={index} className="glass-card">
              <CardContent className="p-6 text-center">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
                  <stat.icon className="w-5 h-5 text-primary" />
                </div>
                <p className="text-2xl font-bold">{stat.value}</p>
                <p className="text-sm text-muted-foreground">{stat.label}</p>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        {/* Photos section — hidden for guests */}
        {!isGuest && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className="mb-8"
          >
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between pb-3">
                <CardTitle className="text-base">Profile Photos</CardTitle>
                {hasPhotoChanges && (
                  <Button
                    size="sm"
                    onClick={handleSavePhotos}
                    className="gap-1.5 glow-primary"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {saved ? 'Saved!' : 'Save'}
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <ProfileImageUpload
                  photos={photos}
                  onChange={setPhotos}
                />
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Account Info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="glass-card">
            <CardHeader>
              <CardTitle>Account Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-secondary/50">
                <User className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Username</p>
                  <p className="font-medium">{user?.username || 'Guest'}</p>
                </div>
              </div>

              {!isGuest && (
                <div className="flex items-center gap-4 p-4 rounded-xl bg-secondary/50">
                  <Mail className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm text-muted-foreground">Email</p>
                    <p className="font-medium">{user?.email}</p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-4 p-4 rounded-xl bg-secondary/50">
                <Calendar className="w-5 h-5 text-muted-foreground" />
                <div>
                  <p className="text-sm text-muted-foreground">Member Since</p>
                  <p className="font-medium">
                    {user?.createdAt
                      ? new Date(user.createdAt).toLocaleDateString('en-US', {
                          month: 'long',
                          year: 'numeric',
                        })
                      : 'Today'}
                  </p>
                </div>
              </div>

              {isGuest && (
                <div className="p-4 rounded-xl bg-primary/10 border border-primary/20">
                  <p className="text-sm text-muted-foreground mb-3">
                    Create an account to unlock all features, add profile photos, and save your chat history.
                  </p>
                  <Link href="/signup">
                    <Button className="w-full glow-primary">
                      Create Account
                    </Button>
                  </Link>
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>

      </div>
    </main>
  )
}
