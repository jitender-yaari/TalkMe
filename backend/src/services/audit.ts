import { Prisma, PrismaClient } from '@prisma/client'
import crypto from 'crypto'

const prisma = new PrismaClient()

export type AuditAction =
  | 'ban_user'
  | 'unban_user'
  | 'change_role'
  | 'resolve_report'
  | 'dismiss_report'
  | 'review_report'
  | 'delete_message'
  | 'delete_room_message'
  | 'login_success'
  | 'login_failed'
  | 'logout'
  | 'guest_login'

/**
 * Log an admin/super-admin action to the AuditLog table.
 */
export async function logAudit(params: {
  actorId: string
  targetId?: string
  action: AuditAction
  entityType?: string
  entityId?: string
  metadata?: Record<string, unknown>
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        targetId: params.targetId,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId,
        metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
      },
    })
  } catch (err) {
    // Audit failures must never break core flows — just log to stderr
    console.error('[Audit] Failed to write audit log:', err)
  }
}

/**
 * Log a login attempt to the LoginHistory table.
 */
export async function logLoginAttempt(params: {
  userId: string
  ip?: string
  userAgent?: string
  success: boolean
  failReason?: string
}): Promise<void> {
  try {
    const ipHash = params.ip
      ? crypto.createHash('sha256').update(params.ip).digest('hex')
      : undefined

    await prisma.loginHistory.create({
      data: {
        userId: params.userId,
        ipHash,
        userAgent: params.userAgent,
        success: params.success,
        failReason: params.failReason,
      },
    })
  } catch (err) {
    console.error('[Audit] Failed to write login history:', err)
  }
}

/**
 * Hash an IP for storage — one-way for privacy compliance.
 */
export function hashIp(ip?: string): string | undefined {
  if (!ip) return undefined
  return crypto.createHash('sha256').update(ip).digest('hex')
}
