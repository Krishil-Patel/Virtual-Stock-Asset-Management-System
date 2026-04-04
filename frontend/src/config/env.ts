/** Spring Boot API (no trailing slash). */
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') ?? 'http://localhost:8080'

/** Show dev-only sign-in options (assume role) in the UI. On by default in Vite dev; set VITE_SHOW_DEV_AUTH=true to force in preview builds. */
export const SHOW_DEV_AUTH_OPTIONS =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_DEV_AUTH === 'true'
