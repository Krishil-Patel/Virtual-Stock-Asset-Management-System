import { API_BASE_URL } from '@/config/env'

export function getErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error) return err.message
  return 'Something went wrong'
}

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(status: number, message: string, body?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

type ProblemBody = { detail?: string; title?: string }

export async function apiFetch(
  path: string,
  options: {
    method?: string
    token?: string | null
    json?: unknown
    headers?: HeadersInit
  } = {},
): Promise<Response> {
  const { method = 'GET', token, json, headers: extraHeaders } = options
  const headers = new Headers(extraHeaders)
  let body: BodyInit | undefined
  if (json !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(json)
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const url = path.startsWith('http') ? path : `${API_BASE_URL}${path.startsWith('/') ? '' : '/'}${path}`
  return fetch(url, { method, headers, body })
}

export async function readJson<T>(res: Response): Promise<T> {
  const text = await res.text()
  const data = text ? (JSON.parse(text) as unknown) : null

  if (!res.ok) {
    const detail =
      data && typeof data === 'object' && data !== null && 'detail' in data
        ? String((data as ProblemBody).detail)
        : res.statusText
    throw new ApiError(res.status, detail || res.statusText, data)
  }

  return data as T
}

export async function readVoid(res: Response): Promise<void> {
  const text = await res.text()
  const data = text ? (JSON.parse(text) as unknown) : null
  if (!res.ok) {
    const detail =
      data && typeof data === 'object' && data !== null && 'detail' in data
        ? String((data as ProblemBody).detail)
        : res.statusText
    throw new ApiError(res.status, detail || res.statusText, data)
  }
}
