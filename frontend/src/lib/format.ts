/** Coerce API numbers (Jackson may emit `null` for BigDecimal). */
export function toFinite(n: unknown, fallback = 0): number {
  if (n == null) return fallback
  const x = Number(n)
  return Number.isFinite(x) ? x : fallback
}

export function formatUsd(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(Number(n))) return '—'
  const v = Number(n)
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: v % 1 === 0 ? 0 : 2,
    minimumFractionDigits: 0,
  }).format(v)
}

export function formatPct(n: number | null | undefined, digits = 2): string {
  if (n == null || !Number.isFinite(Number(n))) return '—'
  const v = Number(n)
  const sign = v > 0 ? '+' : ''
  return `${sign}${v.toFixed(digits)}%`
}

export function pctTrend(n: number | null | undefined): 'up' | 'down' | 'flat' {
  const v = toFinite(n, 0)
  if (v > 0.0001) return 'up'
  if (v < -0.0001) return 'down'
  return 'flat'
}

export function formatQty(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(Number(n))) return '—'
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 8 }).format(Number(n))
}

/**
 * Clean Yahoo RSS headline text (mirrors backend {@code plainTitle}): HTML entities are already
 * decoded server-side; this removes stray Â (U+00C2) from NBSP mojibake and normalizes spaces.
 */
export function formatNewsTitle(raw: string): string {
  let t = raw
    .replaceAll('\u00C2\u00A0', ' ')
    .replaceAll('\u00A0', ' ')
    .replaceAll('\u202F', ' ')
    .replaceAll('\u2007', ' ')
  t = t.replace(/\u00C2(?=\s)/g, '')
  t = t.replace(/(?<=\s)\u00C2/g, '')
  t = t.replace(/[\s\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000\uFEFF]+/g, ' ')
  return t.replace(/ +/g, ' ').trim()
}

export function formatInstant(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = {}): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short', ...opts })
}

/** Value for `<input type="datetime-local" />` in local timezone. */
export function toDatetimeLocalValue(d: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Parse datetime-local string to ISO-8601 for API `Instant`. */
export function fromDatetimeLocalToIso(local: string): string {
  const d = new Date(local)
  if (Number.isNaN(d.getTime())) return new Date().toISOString()
  return d.toISOString()
}

/** `YYYY-MM-DD` from date input → start of that calendar day (UTC) for API `Instant`. */
export function dateInputToInstantStartUtc(ymd: string): string {
  const t = ymd.trim()
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return ''
  return `${t}T00:00:00.000Z`
}

/** `YYYY-MM-DD` from date input → end of that calendar day (UTC) for API `Instant`. */
export function dateInputToInstantEndUtc(ymd: string): string {
  const t = ymd.trim()
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return ''
  return `${t}T23:59:59.999Z`
}
