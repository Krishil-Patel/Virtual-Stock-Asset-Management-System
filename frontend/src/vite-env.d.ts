/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL: string | undefined
  /** When `"true"`, dashboard loads POST /api/v1/ai/dashboard-summary (requires working server AI config). */
  readonly VITE_ENABLE_DASHBOARD_AI: string | undefined
  /** When `"true"`, login shows developer role override (assume role). */
  readonly VITE_SHOW_DEV_AUTH: string | undefined
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
