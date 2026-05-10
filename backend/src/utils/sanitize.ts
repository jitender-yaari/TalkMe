/**
 * XSS sanitization utilities for backend input cleaning.
 *
 * We do NOT use a heavy DOM parser on the server. Instead we:
 * 1. Strip HTML tags entirely from user-supplied text fields
 * 2. Truncate to allowed max lengths
 * 3. Trim whitespace
 *
 * This is defence-in-depth on top of Zod validation — never trust
 * frontend sanitization alone.
 */

// Strip all HTML/XML tags
function stripTags(input: string): string {
  return input.replace(/<[^>]*>/g, '')
}

// Escape characters that could be used for HTML injection if content is ever
// rendered in a context that doesn't escape automatically
function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
}

/**
 * Sanitize a chat / message body.
 * - Strip tags
 * - Trim
 * - Enforce max length
 */
export function sanitizeMessage(input: unknown, maxLen = 2000): string {
  if (typeof input !== 'string') return ''
  return stripTags(input.trim()).slice(0, maxLen)
}

/**
 * Sanitize a short text field (username, reason, etc.)
 */
export function sanitizeText(input: unknown, maxLen = 500): string {
  if (typeof input !== 'string') return ''
  return stripTags(input.trim()).slice(0, maxLen)
}

/**
 * Sanitize and validate a URL (avatar, etc.) — only allow http/https.
 */
export function sanitizeUrl(input: unknown): string | null {
  if (typeof input !== 'string') return null
  try {
    const url = new URL(input.trim())
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
    return url.toString()
  } catch {
    return null
  }
}

/**
 * Deep-sanitize the string fields of an object (shallow, 1 level).
 * Useful for quickly cleaning DTO objects before persistence.
 */
export function sanitizeStringFields<T extends Record<string, unknown>>(
  obj: T,
  fields: (keyof T)[],
  maxLen = 500
): T {
  const result = { ...obj }
  for (const field of fields) {
    if (typeof result[field] === 'string') {
      ;(result as any)[field] = sanitizeText(result[field], maxLen)
    }
  }
  return result
}
