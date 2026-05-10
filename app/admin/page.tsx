'use client'

import { useState } from 'react'
import useSWR, { mutate as globalMutate } from 'swr'
import { motion } from 'framer-motion'
import {
  Users,
  MessageCircle,
  Flag,
  Activity,
  Ban,
  CheckCircle,
  XCircle,
  Search,
  Filter,
  MoreHorizontal,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  Eye,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthStore } from '@/store/auth-store'
import { makeAuthFetcher, apiFetch } from '@/lib/api'
import type {
  AdminStats,
  AdminUser,
  AdminReport,
  AuditLogEntry,
  PaginationMeta,
} from '@/lib/api'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'

type Tab = 'overview' | 'users' | 'reports' | 'audit'

// ──────────────────────────────────────────────────────────────────────────
// Sub-components
// ──────────────────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  icon: Icon,
  highlight,
}: {
  label: string
  value: number | undefined
  icon: React.ElementType
  highlight?: boolean
}) {
  return (
    <Card className="glass-card">
      <CardContent className="p-6">
        <div className="flex items-start justify-between mb-4">
          <div
            className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center',
              highlight ? 'bg-destructive/10' : 'bg-primary/10'
            )}
          >
            <Icon className={cn('w-5 h-5', highlight ? 'text-destructive' : 'text-primary')} />
          </div>
        </div>
        <div>
          {value === undefined ? (
            <Skeleton className="h-8 w-20 mb-1" />
          ) : (
            <p className="text-2xl font-bold">{value.toLocaleString()}</p>
          )}
          <p className="text-sm text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    pending: 'text-warning bg-warning/10',
    reviewed: 'text-primary bg-primary/10',
    resolved: 'text-success bg-success/10',
    dismissed: 'text-muted-foreground bg-secondary',
    active: 'text-success bg-success/10',
    banned: 'text-destructive bg-destructive/10',
    ROLE_USER: 'text-primary bg-primary/10',
    ROLE_ADMIN: 'text-warning bg-warning/10',
    ROLE_SUPER_ADMIN: 'text-destructive bg-destructive/10',
    ROLE_GUEST: 'text-muted-foreground bg-secondary',
  }
  return (
    <span
      className={cn(
        'px-2 py-1 rounded-full text-xs font-medium capitalize',
        map[status] ?? 'text-muted-foreground bg-secondary'
      )}
    >
      {status.replace('ROLE_', '').replace('_', ' ').toLowerCase()}
    </span>
  )
}

function Pagination({
  meta,
  page,
  onPage,
}: {
  meta: PaginationMeta
  page: number
  onPage: (p: number) => void
}) {
  return (
    <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
      <span>
        {meta.total} total — page {page} of {meta.pages}
      </span>
      <div className="flex gap-1">
        <Button
          variant="outline"
          size="icon"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          <ChevronLeft className="w-4 h-4" />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={page >= meta.pages}
          onClick={() => onPage(page + 1)}
        >
          <ChevronRight className="w-4 h-4" />
        </Button>
      </div>
    </div>
  )
}

// ──────────────────────────────────────────────────────────────────────────
// Main Page
// ──────────────────────────────────────────────────────────────────────────

export default function AdminPage() {
  const { accessToken, user } = useAuthStore()
  const fetcher = makeAuthFetcher(accessToken)
  const isSuperAdmin = user?.role === 'ROLE_SUPER_ADMIN'

  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [userSearch, setUserSearch] = useState('')
  const [userPage, setUserPage] = useState(1)
  const [reportPage, setReportPage] = useState(1)
  const [reportStatusFilter, setReportStatusFilter] = useState('')
  const [auditPage, setAuditPage] = useState(1)

  // Ban dialog state
  const [banTarget, setBanTarget] = useState<AdminUser | null>(null)
  const [banReason, setBanReason] = useState('')
  const [banLoading, setBanLoading] = useState(false)

  // ── SWR data fetching ──────────────────────────────────────────────────

  const { data: statsData, isLoading: statsLoading, mutate: refetchStats } = useSWR<{
    stats: AdminStats
  }>(activeTab === 'overview' ? '/api/admin/stats' : null, fetcher, {
    refreshInterval: 30_000,
  })

  const userQueryParams = new URLSearchParams({
    page: String(userPage),
    limit: '20',
    ...(userSearch ? { search: userSearch } : {}),
  })
  const { data: usersData, isLoading: usersLoading, mutate: refetchUsers } = useSWR<{
    users: AdminUser[]
    pagination: PaginationMeta
  }>(
    activeTab === 'users' ? `/api/admin/users?${userQueryParams}` : null,
    fetcher,
    { keepPreviousData: true }
  )

  const reportQueryParams = new URLSearchParams({
    page: String(reportPage),
    limit: '20',
    ...(reportStatusFilter ? { status: reportStatusFilter } : {}),
  })
  const { data: reportsData, isLoading: reportsLoading, mutate: refetchReports } = useSWR<{
    reports: AdminReport[]
    pagination: PaginationMeta
  }>(
    activeTab === 'reports' ? `/api/admin/reports?${reportQueryParams}` : null,
    fetcher,
    { keepPreviousData: true }
  )

  const auditQueryParams = new URLSearchParams({
    page: String(auditPage),
    limit: '20',
  })
  const { data: auditData, isLoading: auditLoading } = useSWR<{
    logs: AuditLogEntry[]
    pagination: PaginationMeta
  }>(
    activeTab === 'audit' && isSuperAdmin
      ? `/api/super-admin/audit-log?${auditQueryParams}`
      : null,
    fetcher,
    { keepPreviousData: true }
  )

  // Also fetch overview reports preview
  const { data: overviewReportsData } = useSWR<{
    reports: AdminReport[]
    pagination: PaginationMeta
  }>(
    activeTab === 'overview' ? '/api/admin/reports?limit=5&page=1' : null,
    fetcher
  )

  // ── Actions ────────────────────────────────────────────────────────────

  async function handleBan() {
    if (!banTarget || !banReason.trim()) return
    setBanLoading(true)
    try {
      await apiFetch(`/api/admin/users/${banTarget.id}/ban`, {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ reason: banReason }),
      })
      toast.success(`${banTarget.username} has been banned.`)
      setBanTarget(null)
      setBanReason('')
      refetchUsers()
    } catch (err: any) {
      toast.error(err.message || 'Failed to ban user')
    } finally {
      setBanLoading(false)
    }
  }

  async function handleUnban(userId: string, username: string) {
    try {
      await apiFetch(`/api/admin/users/${userId}/unban`, {
        method: 'POST',
        token: accessToken,
      })
      toast.success(`${username} has been unbanned.`)
      refetchUsers()
    } catch (err: any) {
      toast.error(err.message || 'Failed to unban user')
    }
  }

  async function handleReportAction(
    reportId: string,
    action: 'resolve' | 'dismiss' | 'review'
  ) {
    try {
      await apiFetch(`/api/admin/reports/${reportId}/action`, {
        method: 'POST',
        token: accessToken,
        body: JSON.stringify({ action }),
      })
      toast.success(`Report ${action}d.`)
      refetchReports()
      refetchStats()
    } catch (err: any) {
      toast.error(err.message || 'Failed to update report')
    }
  }

  const stats = statsData?.stats

  const tabs: Tab[] = isSuperAdmin
    ? ['overview', 'users', 'reports', 'audit']
    : ['overview', 'users', 'reports']

  // ── Render ─────────────────────────────────────────────────────────────

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 pt-24 pb-12">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 flex items-center justify-between"
        >
          <div>
            <h1 className="text-3xl font-bold mb-1">Admin Dashboard</h1>
            <p className="text-muted-foreground flex items-center gap-2">
              {isSuperAdmin ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-destructive" />
                  Super Admin — full access
                </>
              ) : (
                <>
                  <UserCheck className="w-4 h-4 text-primary" />
                  Admin — moderation access
                </>
              )}
            </p>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetchStats()
              refetchUsers()
              refetchReports()
            }}
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </motion.div>

        {/* Tabs */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="flex gap-2 mb-8 overflow-x-auto pb-2"
        >
          {tabs.map((tab) => (
            <Button
              key={tab}
              variant={activeTab === tab ? 'default' : 'ghost'}
              onClick={() => setActiveTab(tab)}
              className="capitalize"
            >
              {tab}
            </Button>
          ))}
        </motion.div>

        {/* ─── OVERVIEW ─────────────────────────────────────────────── */}
        {activeTab === 'overview' && (
          <>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
            >
              <StatCard label="Total Users" value={stats?.totalUsers} icon={Users} />
              <StatCard label="Online Now" value={stats?.onlineNow} icon={Activity} />
              <StatCard label="Total Messages" value={stats?.totalMessages} icon={MessageCircle} />
              <StatCard
                label="Pending Reports"
                value={stats?.pendingReports}
                icon={Flag}
                highlight={(stats?.pendingReports ?? 0) > 0}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8"
            >
              <StatCard label="Banned Users" value={stats?.bannedUsers} icon={Ban} highlight />
              <StatCard label="New Users (24h)" value={stats?.newUsersLast24h} icon={UserCheck} />
              <StatCard label="Conversations" value={stats?.totalConversations} icon={MessageCircle} />
              <StatCard label="Total Reports" value={stats?.totalReports} icon={Flag} />
            </motion.div>

            {/* Recent reports preview */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Card className="glass-card">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="flex items-center gap-2">
                    <Flag className="w-5 h-5 text-primary" />
                    Recent Reports
                  </CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => setActiveTab('reports')}>
                    View All
                  </Button>
                </CardHeader>
                <CardContent>
                  {!overviewReportsData ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-10 w-full" />
                      ))}
                    </div>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Reporter</TableHead>
                          <TableHead>Reported</TableHead>
                          <TableHead>Reason</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Time</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {overviewReportsData.reports.slice(0, 5).map((r) => (
                          <TableRow key={r.id}>
                            <TableCell className="font-medium">{r.reporter.username}</TableCell>
                            <TableCell>{r.reportedUser.username}</TableCell>
                            <TableCell>{r.reason}</TableCell>
                            <TableCell>
                              <StatusBadge status={r.status} />
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                              {new Date(r.createdAt).toLocaleDateString()}
                            </TableCell>
                          </TableRow>
                        ))}
                        {overviewReportsData.reports.length === 0 && (
                          <TableRow>
                            <TableCell
                              colSpan={5}
                              className="text-center text-muted-foreground py-8"
                            >
                              No reports found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </>
        )}

        {/* ─── USERS ────────────────────────────────────────────────── */}
        {activeTab === 'users' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Users className="w-5 h-5 text-primary" />
                  User Management
                </CardTitle>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      placeholder="Search users..."
                      value={userSearch}
                      onChange={(e) => {
                        setUserSearch(e.target.value)
                        setUserPage(1)
                      }}
                      className="pl-10 w-64"
                    />
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {usersLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Username</TableHead>
                          <TableHead>Email</TableHead>
                          <TableHead>Role</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Online</TableHead>
                          <TableHead>Reports</TableHead>
                          <TableHead>Joined</TableHead>
                          <TableHead></TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {usersData?.users.map((u) => (
                          <TableRow key={u.id}>
                            <TableCell className="font-medium">{u.username}</TableCell>
                            <TableCell className="text-muted-foreground">
                              {u.email || '—'}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={u.role} />
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={u.isBanned ? 'banned' : 'active'} />
                            </TableCell>
                            <TableCell>
                              <span
                                className={cn(
                                  'w-2 h-2 rounded-full inline-block',
                                  u.isOnline ? 'bg-success' : 'bg-muted'
                                )}
                              />
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {u._count.reportedBy}
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                              {new Date(u.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon">
                                    <MoreHorizontal className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem asChild>
                                    <a
                                      href={`/users/${u.id}`}
                                      target="_blank"
                                      rel="noreferrer"
                                    >
                                      <Eye className="w-4 h-4 mr-2" />
                                      View Profile
                                    </a>
                                  </DropdownMenuItem>
                                  <DropdownMenuSeparator />
                                  {u.isBanned ? (
                                    <DropdownMenuItem
                                      onClick={() => handleUnban(u.id, u.username)}
                                    >
                                      <CheckCircle className="w-4 h-4 mr-2 text-success" />
                                      Unban User
                                    </DropdownMenuItem>
                                  ) : (
                                    <DropdownMenuItem
                                      className="text-destructive"
                                      onClick={() => setBanTarget(u)}
                                    >
                                      <Ban className="w-4 h-4 mr-2" />
                                      Ban User
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </TableCell>
                          </TableRow>
                        ))}
                        {usersData?.users.length === 0 && (
                          <TableRow>
                            <TableCell
                              colSpan={8}
                              className="text-center text-muted-foreground py-8"
                            >
                              No users found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                    {usersData?.pagination && (
                      <Pagination
                        meta={usersData.pagination}
                        page={userPage}
                        onPage={setUserPage}
                      />
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ─── REPORTS ──────────────────────────────────────────────── */}
        {activeTab === 'reports' && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="glass-card">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Flag className="w-5 h-5 text-primary" />
                  Reports Management
                </CardTitle>
                <div className="flex items-center gap-2">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="outline" size="sm">
                        <Filter className="w-4 h-4 mr-2" />
                        {reportStatusFilter || 'All statuses'}
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {['', 'pending', 'reviewed', 'resolved', 'dismissed'].map((s) => (
                        <DropdownMenuItem
                          key={s}
                          onClick={() => {
                            setReportStatusFilter(s)
                            setReportPage(1)
                          }}
                        >
                          {s || 'All'}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardHeader>
              <CardContent>
                {reportsLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Reporter</TableHead>
                          <TableHead>Reported</TableHead>
                          <TableHead>Reason</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {reportsData?.reports.map((r) => (
                          <TableRow key={r.id}>
                            <TableCell className="font-medium">{r.reporter.username}</TableCell>
                            <TableCell>
                              <span
                                className={cn(
                                  r.reportedUser.isBanned &&
                                    'line-through text-muted-foreground'
                                )}
                              >
                                {r.reportedUser.username}
                              </span>
                              {r.reportedUser.isBanned && (
                                <span className="ml-1 text-xs text-destructive">(banned)</span>
                              )}
                            </TableCell>
                            <TableCell className="max-w-[180px] truncate">{r.reason}</TableCell>
                            <TableCell>
                              <StatusBadge status={r.status} />
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                              {new Date(r.createdAt).toLocaleDateString()}
                            </TableCell>
                            <TableCell>
                              {r.status === 'pending' && (
                                <div className="flex items-center gap-1">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-success hover:text-success"
                                    title="Resolve"
                                    onClick={() => handleReportAction(r.id, 'resolve')}
                                  >
                                    <CheckCircle className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-warning hover:text-warning"
                                    title="Mark as reviewed"
                                    onClick={() => handleReportAction(r.id, 'review')}
                                  >
                                    <Eye className="w-4 h-4" />
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="text-destructive hover:text-destructive"
                                    title="Dismiss"
                                    onClick={() => handleReportAction(r.id, 'dismiss')}
                                  >
                                    <XCircle className="w-4 h-4" />
                                  </Button>
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        ))}
                        {reportsData?.reports.length === 0 && (
                          <TableRow>
                            <TableCell
                              colSpan={6}
                              className="text-center text-muted-foreground py-8"
                            >
                              No reports found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                    {reportsData?.pagination && (
                      <Pagination
                        meta={reportsData.pagination}
                        page={reportPage}
                        onPage={setReportPage}
                      />
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* ─── AUDIT LOG (SUPER_ADMIN only) ─────────────────────────── */}
        {activeTab === 'audit' && isSuperAdmin && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card className="glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-destructive" />
                  Audit Log
                  <span className="text-xs font-normal text-muted-foreground ml-2">
                    Super Admin only
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {auditLoading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Actor</TableHead>
                          <TableHead>Action</TableHead>
                          <TableHead>Target</TableHead>
                          <TableHead>Entity</TableHead>
                          <TableHead>Date</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {auditData?.logs.map((log) => (
                          <TableRow key={log.id}>
                            <TableCell className="font-medium">
                              {log.actor.username}
                              <StatusBadge status={log.actor.role} />
                            </TableCell>
                            <TableCell>
                              <code className="text-xs bg-secondary px-1.5 py-0.5 rounded">
                                {log.action}
                              </code>
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {log.target?.username || '—'}
                            </TableCell>
                            <TableCell className="text-muted-foreground text-xs">
                              {log.entityType ? `${log.entityType}:${log.entityId?.slice(0, 8)}` : '—'}
                            </TableCell>
                            <TableCell className="text-muted-foreground text-sm">
                              {new Date(log.createdAt).toLocaleString()}
                            </TableCell>
                          </TableRow>
                        ))}
                        {auditData?.logs.length === 0 && (
                          <TableRow>
                            <TableCell
                              colSpan={5}
                              className="text-center text-muted-foreground py-8"
                            >
                              No audit records found
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                    {auditData?.pagination && (
                      <Pagination
                        meta={auditData.pagination}
                        page={auditPage}
                        onPage={setAuditPage}
                      />
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>

      {/* ─── Ban dialog ──────────────────────────────────────────────── */}
      <Dialog open={!!banTarget} onOpenChange={(o) => !o && setBanTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ban {banTarget?.username}</DialogTitle>
            <DialogDescription>
              This will immediately revoke all sessions. Provide a reason.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            placeholder="Reason for ban..."
            value={banReason}
            onChange={(e) => setBanReason(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setBanTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={!banReason.trim() || banLoading}
              onClick={handleBan}
            >
              {banLoading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
              Ban User
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
