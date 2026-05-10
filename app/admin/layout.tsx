import { AuthGuard } from '@/components/providers/auth-guard'

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard requireAuth allowedRoles={['ROLE_ADMIN', 'ROLE_SUPER_ADMIN']}>
      {children}
    </AuthGuard>
  )
}
