import type { ReactNode } from 'react'
import type { Meta } from '../api'
import { TYPE_LABELS } from '../format'

type Props = {
  meta: Meta
  region: string | null
  onRegion: (r: string | null) => void
  // Omit a pair to hide that filter on views where it has no effect.
  group?: string | null
  onGroup?: (g: string | null) => void
  lguType?: string
  onLguType?: (t: string) => void
  query?: string
  onQuery?: (q: string) => void
  onReset: () => void
  children?: ReactNode
}

// Filters are shown directly; each view passes only the ones that apply to it.
export default function FilterBar({ meta, region, onRegion, group, onGroup, lguType, onLguType, query, onQuery, onReset, children }: Props) {
  const filtered = Boolean(region || (onGroup && group) || (onLguType && lguType) || (onQuery && query))
  return (
    <div className="filter-bar">
      <select value={region ?? ''} onChange={(e) => onRegion(e.target.value || null)} aria-label="Region">
        <option value="">All regions</option>
        {meta.regions.map((r) => <option key={r.region_code} value={r.region_code}>{r.region_short}</option>)}
      </select>
      {onLguType && (
        <select value={lguType} onChange={(e) => onLguType(e.target.value)} aria-label="LGU type">
          <option value="">All LGU types</option>
          {meta.lgu_types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>)}
        </select>
      )}
      {onGroup && (
        <select value={group ?? ''} onChange={(e) => onGroup(e.target.value || null)} aria-label="Action group">
          <option value="">All action groups</option>
          {meta.action_groups.map((g) => <option key={g.group} value={g.group}>{g.group}</option>)}
        </select>
      )}
      {filtered && <button type="button" className="btn ghost sm" onClick={onReset}>✕ Reset</button>}
      <div className="spacer" />
      {children}
    </div>
  )
}
