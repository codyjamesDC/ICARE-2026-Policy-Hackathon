export const GROUP_COLORS: Record<string, string> = {
  'Priority review': '#b3261e',
  'Technical assistance': '#e07b00',
  'National support candidate': '#5b4fc4',
  'Reporting fix': '#0b7a75',
  'Insufficient data': '#8a8f98',
  'No major flag': '#c9d6cf',
}

export const TYPE_LABELS: Record<string, string> = {
  municipality: 'Municipality',
  component_city: 'Component city',
  highly_urbanized_city: 'HUC',
  province_government: 'Province government',
}

export const TAG_LABELS: Record<string, string> = {
  untraceable: 'Untraceable',
  crowding_alert: 'Crowding alert',
  robust_flag: 'Robust flag',
  unusual_year: 'Unusual year',
}

export function tagLabel(tag: string): string {
  if (tag.startsWith('verify_fy')) {
    const years = tag.replace('verify_fy_', '').replace('verify_fy', '').split('_').filter(Boolean)
    return years.length ? `Verify FY ${years.join(', ')}` : 'Verify reporting'
  }
  return TAG_LABELS[tag] ?? tag
}

const NA = '—'

export function pct(v: number | null | undefined, digits = 0): string {
  return v === null || v === undefined || Number.isNaN(v) ? NA : `${(v * 100).toFixed(digits)}%`
}

export function num(v: number | null | undefined, digits = 2): string {
  return v === null || v === undefined || Number.isNaN(v) ? NA : v.toFixed(digits)
}

export function php(v: number | null | undefined): string {
  if (v === null || v === undefined || Number.isNaN(v)) return NA
  const a = Math.abs(v)
  if (a >= 1e9) return `₱${(v / 1e9).toFixed(2)}B`
  if (a >= 1e6) return `₱${(v / 1e6).toFixed(1)}M`
  if (a >= 1e3) return `₱${(v / 1e3).toFixed(0)}K`
  return `₱${v.toFixed(0)}`
}

export function int(v: number | null | undefined): string {
  return v === null || v === undefined || Number.isNaN(v) ? NA : Math.round(v).toLocaleString('en-PH')
}

export function signed(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || Number.isNaN(v)) return NA
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}`
}

export function toCSV(rows: Record<string, unknown>[], columns: string[]): string {
  const esc = (x: unknown) => {
    if (x === null || x === undefined) return ''
    const s = Array.isArray(x) ? x.join('; ') : String(x)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  return [columns.join(','), ...rows.map((r) => columns.map((c) => esc(r[c])).join(','))].join('\n')
}

export function download(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}
