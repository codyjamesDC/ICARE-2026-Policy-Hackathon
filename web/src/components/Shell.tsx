import { useEffect, useRef, useState } from 'react'
import { api, type LguRow, type Setting } from '../api'
import { GROUP_COLORS, TYPE_LABELS } from '../format'

export type View = 'overview' | 'ranking' | 'queue' | 'explore' | 'method'

// Minimal inline icons (no icon library needed).
const ICONS: Record<string, string> = {
  dashboard: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  ranking: 'M3 17h4v4H3v-4zm7-6h4v10h-4V11zm7-8h4v18h-4V3z',
  regions: 'M15 4l-6-2-6 2v16l6-2 6 2 6-2V2l-6 2zm-6 14V4m6 16V6',
  queue: 'M4 6h16M4 12h16M4 18h10',
  method: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 6v.01M11 11h1v6h1',
  settings: 'M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 00-2-1.2L14.5 2h-5l-.4 2.6a7 7 0 00-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 002 1.2l.4 2.6h5l.4-2.6a7 7 0 002-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
  search: 'M11 4a7 7 0 105.3 11.6L21 20M11 4a7 7 0 010 14',
  info: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 9v6m0-10v.01',
  collapse: 'M15 6l-6 6 6 6',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  coins: 'M4 7c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zm0 0v10c0 1.7 3.6 3 8 3s8-1.3 8-3V7M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3',
  shield: 'M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.500-7-10V6zm-3 9l2 2 4-4',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zm0-6v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4l1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4',
  moon: 'M21 13A9 9 0 1111 3a7 7 0 0010 10z',
}

export function Icon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  )
}

const NAV: { id: View; label: string; icon: string }[] = [
  { id: 'overview', label: 'Overview', icon: 'dashboard' },
  { id: 'ranking', label: 'Find an LGU', icon: 'search' },
  { id: 'queue', label: 'Follow-ups', icon: 'queue' },
  { id: 'explore', label: 'Explore', icon: 'regions' },
  { id: 'method', label: 'Method & Sources', icon: 'method' },
]

type SidebarProps = {
  view: View
  onView: (v: View) => void
  onSettings: () => void
  collapsed: boolean
  queueCount: number | null
  version: string
}

export function Sidebar({ view, onView, onSettings, collapsed, queueCount, version }: SidebarProps) {
  return (
    <nav className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Main">
      <div className="logo">
        <div className="logo-mark" aria-hidden><img src="/logo.png" alt="" /></div>
        {!collapsed && (
          <div>
            <b className="wordmark">EDU-MONEYTOR</b>
            <small>School Fund Accountability DSS</small>
          </div>
        )}
      </div>
      <ul>
        {NAV.map((n) => (
          <li key={n.id}>
            <button className={`nav-item ${view === n.id ? 'on' : ''}`} onClick={() => onView(n.id)} title={n.label} aria-current={view === n.id ? 'page' : undefined}>
              <Icon name={n.icon} />
              {!collapsed && <span>{n.label}</span>}
              {!collapsed && n.id === 'queue' && queueCount != null && (
                <em className="badge" title={`${queueCount} LGUs for priority review: high need and repeated low spending. Open the queue to see all rules.`}>{queueCount}</em>
              )}
            </button>
          </li>
        ))}
      </ul>
      <div className="sidebar-foot">
        <button className="nav-item" onClick={onSettings} title="Settings">
          <Icon name="settings" />
          {!collapsed && <span>Settings</span>}
        </button>
        {!collapsed && <p className="ver">{version}</p>}
      </div>
    </nav>
  )
}

// Global search in the top bar: type a name, province or PSGC; pick a result to open its profile.
export function GlobalSearch({ setting, onPick }: { setting: Setting; onPick: (psgc: string) => void }) {
  const [q, setQ] = useState('')
  const [result, setResult] = useState<{ query: string; rows: LguRow[] } | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const box = useRef<HTMLDivElement | null>(null)
  const trimmed = q.trim()

  useEffect(() => {
    if (trimmed.length < 2) return
    let alive = true
    const id = setTimeout(() => {
      api.risk(setting, { level: 'all', q: trimmed, limit: 8, sort: 'risk_rank' })
        .then((r) => alive && setResult({ query: trimmed, rows: r.rows }))
        .catch(() => alive && setResult({ query: trimmed, rows: [] }))
    }, 250)
    return () => {
      alive = false
      clearTimeout(id)
    }
  }, [trimmed, setting])

  useEffect(() => {
    const close = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [])

  const ready = trimmed.length >= 2 && result?.query === trimmed
  const shown = ready ? result.rows : []
  const activeIdx = shown.length ? Math.min(active, shown.length - 1) : -1
  const showList = open && ready

  const selectRow = (psgc: string) => {
    onPick(psgc)
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false)
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      if (shown.length) setActive((i) => (i + 1) % shown.length)
      return
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      setOpen(true)
      if (shown.length) setActive((i) => (i - 1 + shown.length) % shown.length)
      return
    }
    if (e.key === 'Enter' && showList && activeIdx >= 0 && shown[activeIdx]) {
      e.preventDefault()
      selectRow(shown[activeIdx].psgc10)
    }
  }

  return (
    <div className="search" ref={box}>
      <Icon name="search" size={16} />
      <input
        type="search"
        value={q}
        placeholder="Search city, municipality, province or PSGC…"
        aria-label="Search LGUs"
        role="combobox"
        aria-expanded={showList}
        aria-autocomplete="list"
        aria-controls="global-search-listbox"
        aria-activedescendant={showList && activeIdx >= 0 ? `search-opt-${shown[activeIdx].psgc10}` : undefined}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true) }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul id="global-search-listbox" className="search-results" role="listbox">
          {shown.length > 0 ? shown.map((r, i) => (
            <li key={r.psgc10} id={`search-opt-${r.psgc10}`} role="option" aria-selected={i === activeIdx}>
              <button type="button" className={i === activeIdx ? 'active' : ''} onMouseEnter={() => setActive(i)} onClick={() => selectRow(r.psgc10)}>
                <i className="dot" style={{ background: GROUP_COLORS[r.action_group] }} />
                <span><b>{r.name}</b><small>{TYPE_LABELS[r.lgu_type] ?? r.lgu_type} · {r.province_name ?? r.region_name}</small></span>
                <em>{r.action_group}</em>
              </button>
            </li>
          )) : (
            <li className="search-empty" role="option" aria-selected={false} aria-disabled="true">No matching LGUs</li>
          )}
        </ul>
      )}
    </div>
  )
}
