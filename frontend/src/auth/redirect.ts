/**
 * Safe in-app path after sign-in. Rejects open redirects.
 */
export function resolvePostAuthPath(state: unknown): string {
  const from = (state as { from?: string } | null)?.from
  if (typeof from === 'string' && from.startsWith('/app') && !from.includes('//')) {
    return from
  }
  return '/app/dashboard'
}
