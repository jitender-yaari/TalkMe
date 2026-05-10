import { AuthGuard } from '@/components/providers/auth-guard'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requireAuth allowedRoles={['ROLE_ADMIN', 'ROLE_SUPER_ADMIN']}>
      {children}
    </AuthGuard>
  )
}
