'use client'

import { useEffect, useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search,
  Users,
  Zap,
  Filter,
  X,
  Loader2,
  UserSearch,
  Clock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UserCard } from '@/components/social/user-card'
import { useSocial } from '@/hooks/use-social'
import { useMessaging } from '@/hooks/use-messaging'
import { useAuthStore } from '@/store/auth-store'
import { useChatStore } from '@/store/chat-store'
import type { FriendshipStatus } from '@/types'

const DEBOUNCE_MS = 350

export function DiscoverUsers() {
  const router = useRouter()
  const { user, isGuest } = useAuthStore()
  const { onlineCount } = useChatStore()

  const {
    discoverUsers,
    discoverLoading,
    hasMoreDiscover,
    searchResults,
    searchLoading,
    searchQuery,
    hasMoreSearch,
    recentSearches,
    fetchDiscover,
    searchUsers,
    fetchSearchHistory,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriendAction,
    setSearchQuery,
  } = useSocial()

  const { startConversation } = useMessaging()

  const [filters, setFilters] = useState({
    gender: '',
    ageMin: '',
    ageMax: '',
    region: '',
    interest: '',
    language: '',
    onlineOnly: false,
    recentlyActive: false,
  })
  const [showFilters, setShowFilters] = useState(false)
  const debounceRef = useRef<NodeJS.Timeout | null>(null)
  const observerRef = useRef<IntersectionObserver | null>(null)
  const loadMoreRef = useRef<HTMLDivElement | null>(null)

  const isSearching = searchQuery.trim().length > 0
  const displayUsers = isSearching ? searchResults : discoverUsers

  // Initial load
  useEffect(() => {
    fetchDiscover()
    fetchSearchHistory()
  }, [])

  // Debounced search
  const handleSearchChange = useCallback((value: string) => {
    setSearchQuery(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    if (value.trim()) {
      debounceRef.current = setTimeout(() => {
        searchUsers(value)
      }, DEBOUNCE_MS)
    }
  }, [searchUsers, setSearchQuery])

  const clearSearch = useCallback(() => {
    setSearchQuery('')
    if (debounceRef.current) clearTimeout(debounceRef.current)
  }, [setSearchQuery])

  // Infinite scroll
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          if (isSearching && hasMoreSearch && !searchLoading) {
            searchUsers(searchQuery, true)
          } else if (!isSearching && hasMoreDiscover && !discoverLoading) {
            fetchDiscover({ loadMore: true, ...filters })
          }
        }
      },
      { threshold: 0.5 }
    )

    if (loadMoreRef.current) observer.observe(loadMoreRef.current)
    observerRef.current = observer

    return () => observer.disconnect()
  }, [isSearching, hasMoreSearch, hasMoreDiscover, searchLoading, discoverLoading, searchQuery])

  // Apply filters
  const applyFilters = useCallback(() => {
    fetchDiscover(filters)
  }, [filters, fetchDiscover])

  // Message a user
  const handleMessage = useCallback(async (targetUserId: string) => {
    if (isGuest) { router.push('/login'); return }
    const result = await startConversation(targetUserId)
    if (result) {
      router.push(`/messages/${result.conversationId}`)
    }
  }, [isGuest, startConversation, router])

  // Friend action handler
  const handleFriendAction = useCallback(async (userId: string, status: FriendshipStatus) => {
    if (isGuest) { router.push('/login'); return }
    if (status === 'none') {
      await sendFriendRequest(userId)
    } else if (status === 'request_received') {
      // Find the request ID from the friendRequests store
      await sendFriendRequest(userId) // Will auto-accept if there's a pending received
    } else if (status === 'friends') {
      await removeFriendAction(userId)
    }
  }, [isGuest, sendFriendRequest, removeFriendAction, router])

  return (
    <div className="min-h-screen pt-20 pb-16">
      <div className="container mx-auto px-4 max-w-7xl">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3 text-balance">
                <Users className="w-8 h-8 text-primary" />
                Discover People
              </h1>
              <p className="text-muted-foreground mt-1 text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-online animate-pulse" />
                  <span className="font-semibold text-foreground">{onlineCount.toLocaleString()}</span>
                  {' '}people online
                </span>
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="gap-2 self-start sm:self-auto"
              onClick={() => router.push('/chat')}
            >
              <Zap className="w-4 h-4 text-primary" />
              Random Chat
            </Button>
          </div>

          {/* Search bar */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or username..."
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pl-10 pr-10 h-11 bg-secondary/50 border-border/50 focus:bg-background"
              />
              {searchQuery && (
                <button
                  onClick={clearSearch}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
            <Button
              variant={showFilters ? 'default' : 'outline'}
              size="icon"
              className="h-11 w-11 shrink-0"
              onClick={() => setShowFilters((v) => !v)}
            >
              <Filter className="w-4 h-4" />
            </Button>
          </div>

          {/* Recent searches */}
          <AnimatePresence>
            {!searchQuery && recentSearches.length > 0 && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-2 flex items-center gap-2 flex-wrap"
              >
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" /> Recent:
                </span>
                {recentSearches.slice(0, 5).map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSearchChange(q)}
                    className="text-xs px-2.5 py-1 rounded-full bg-secondary hover:bg-secondary/80 text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Filters */}
          <AnimatePresence>
            {showFilters && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-3 p-4 glass-card flex flex-wrap gap-3 items-end"
              >
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Gender</label>
                  <Select value={filters.gender} onValueChange={(v) => setFilters((f) => ({ ...f, gender: v === 'all' ? '' : v }))}>
                    <SelectTrigger className="h-9 w-36 bg-background">
                      <SelectValue placeholder="Any gender" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Any gender</SelectItem>
                      <SelectItem value="male">Male</SelectItem>
                      <SelectItem value="female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Age</label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min={13}
                      max={120}
                      placeholder="Min"
                      value={filters.ageMin}
                      onChange={(e) => setFilters((f) => ({ ...f, ageMin: e.target.value }))}
                      className="h-9 w-20 bg-background"
                    />
                    <Input
                      type="number"
                      min={13}
                      max={120}
                      placeholder="Max"
                      value={filters.ageMax}
                      onChange={(e) => setFilters((f) => ({ ...f, ageMax: e.target.value }))}
                      className="h-9 w-20 bg-background"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Region</label>
                  <Input
                    value={filters.region}
                    onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value }))}
                    placeholder="Region"
                    className="h-9 w-36 bg-background"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Interest</label>
                  <Input
                    value={filters.interest}
                    onChange={(e) => setFilters((f) => ({ ...f, interest: e.target.value }))}
                    placeholder="Interest"
                    className="h-9 w-36 bg-background"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Language</label>
                  <Input
                    value={filters.language}
                    onChange={(e) => setFilters((f) => ({ ...f, language: e.target.value }))}
                    placeholder="Language"
                    className="h-9 w-36 bg-background"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Status</label>
                  <Button
                    variant={filters.onlineOnly ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilters((f) => ({ ...f, onlineOnly: !f.onlineOnly }))}
                    className="h-9 gap-2"
                  >
                    <span className={`w-2 h-2 rounded-full ${filters.onlineOnly ? 'bg-primary-foreground' : 'bg-online'}`} />
                    Online
                  </Button>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium text-muted-foreground">Activity</label>
                  <Button
                    variant={filters.recentlyActive ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setFilters((f) => ({ ...f, recentlyActive: !f.recentlyActive }))}
                    className="h-9"
                  >
                    Recent
                  </Button>
                </div>

                <Button size="sm" onClick={applyFilters} className="h-9">
                  Apply Filters
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setFilters({
                      gender: '',
                      ageMin: '',
                      ageMax: '',
                      region: '',
                      interest: '',
                      language: '',
                      onlineOnly: false,
                      recentlyActive: false,
                    })
                    fetchDiscover()
                  }}
                  className="h-9"
                >
                  Reset
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* User Grid */}
        {discoverLoading && displayUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin mb-3" />
            <p>Loading users...</p>
          </div>
        ) : displayUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
              <UserSearch className="w-10 h-10 text-muted-foreground" />
            </div>
            <h3 className="font-semibold text-lg mb-2">
              {isSearching ? 'No users found' : 'No users to discover'}
            </h3>
            <p className="text-muted-foreground text-sm max-w-xs">
              {isSearching
                ? `No results for "${searchQuery}". Try a different search term.`
                : 'Be the first to join the community!'}
            </p>
            {isSearching && (
              <Button variant="outline" size="sm" onClick={clearSearch} className="mt-4">
                Clear Search
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {displayUsers.map((user, i) => (
                <UserCard
                  key={user.id}
                  user={user}
                  index={i}
                  onMessage={handleMessage}
                  onFriendAction={handleFriendAction}
                />
              ))}
            </div>

            {/* Load more sentinel */}
            <div ref={loadMoreRef} className="h-8 flex items-center justify-center mt-6">
              {(discoverLoading || searchLoading) && displayUsers.length > 0 && (
                <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
