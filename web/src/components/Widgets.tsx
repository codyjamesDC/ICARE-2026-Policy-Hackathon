import { useMemo, useState, type ReactNode } from 'react'
import Plot from '../Plot'
import type { LguRow, RegionRow } from '../api'
import { GROUP_COLORS, GROUP_PLAIN, int, num, pct, php } from '../format'
import { useCountUp } from '../hooks'
import { C } from '../theme'

type Group = { group: string; action: string; count: number; gap_php: number }
const FLAGGED = ['Priority review', 'Technical assistance', 'National support candidate', 'Reporting fix']
const SPENDING = ['Priority review', 'Technical assistance']

// ---------------------------------------------------------------- section wrapper
export function Section({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <section className="section reveal">
      <header className="section-head">
        <div><h2>{title}</h2><p>{sub}</p></div>
      </header>
      {children}
    </section>
  )
}

// ---------------------------------------------------------------- KPI cards
type Kpi = { label: string; value: number | null; fmt: (v: number) => string; sub: ReactNode; icon: string; tone: string; help: string }

const KPI_ICONS: Record<string, string> = {
  flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
  peso: 'M7 20V4h6a4 4 0 010 8H7m-3-5h12M4 10h12',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6zM3 3l18 18',
  coins: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2 2 4-4',
}

function KpiCard({ k, i }: { k: Kpi; i: number }) {
  const v = useCountUp(k.value)
  const [pinned, setPinned] = useState(false)
  const togglePin = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget
    setPinned((prev) => {
      if (prev) el.blur()
      return !prev
    })
  }
  return (
    <div
      className="kpi-wrap"
      style={{ ['--tone' as string]: k.tone, ['--i' as string]: i }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setPinned(false)
      }}
    >
      <div
        className="kpi"
        role="button"
        tabIndex={0}
        aria-expanded={pinned}
        aria-describedby={`kpi-how-${i}`}
        onClick={togglePin}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            setPinned((prev) => !prev)
          } else if (e.key === 'Escape') {
            setPinned(false)
            e.currentTarget.blur()
          }
        }}
        style={{ cursor: 'pointer' }}
      >
        <div className="kpi-top">
          <span className="kpi-icon">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={KPI_ICONS[k.icon]} /></svg>
          </span>
          <span className="kpi-label">{k.label}</span>
          <span className="kpi-info" aria-hidden>i</span>
        </div>
        {v == null ? <span className="skeleton kpi-skel" /> : <b>{k.fmt(v)}</b>}
        <small>{k.sub}</small>
      </div>
      <div
        className="kpi-how"
        id={`kpi-how-${i}`}
        role="tooltip"
        style={pinned ? { opacity: 1, transform: 'translateY(0)' } : undefined}
      >
        <span>How it's calculated</span>
        <p>{k.help}</p>
      </div>
    </div>
  )
}

export function KpiRow({ groups, robust, regions, scope }: { groups: Group[] | null; robust: number | null; regions: RegionRow[] | null; scope: string }) {
  const g = groups ?? []
  const flagged = g.filter((x) => FLAGGED.includes(x.group)).reduce((a, x) => a + x.count, 0)
  const total = g.reduce((a, x) => a + x.count, 0)
  const spendGap = g.filter((x) => SPENDING.includes(x.group)).reduce((a, x) => a + x.gap_php, 0)
  const reporting = g.find((x) => x.group === 'Reporting fix')?.count ?? 0
  const cnt = (name: string) => g.find((x) => x.group === name)?.count ?? 0
  const lowSpending = cnt('Priority review') + cnt('Technical assistance')
  const needPriority = cnt('National support candidate')
  const spent = useMemo(() => {
    if (!regions?.length) return null
    const r = regions as (RegionRow & { total_collections_window_php?: number; total_spending_window_php?: number })[]
    const matched =
      scope && scope !== 'Philippines'
        ? r.filter((x) => x.region_short === scope || x.region_name === scope || x.region_code === scope)
        : r
    if (!matched.length) return null
    const c = matched.reduce((a, x) => a + (x.total_collections_window_php ?? 0), 0)
    const s = matched.reduce((a, x) => a + (x.total_spending_window_php ?? 0), 0)
    if (c > 0) return s / c
    return matched.length === 1 ? matched[0].pooled_ratio : null
  }, [regions, scope])
  const ready = groups !== null
  const kpis: Kpi[] = [
    { label: 'LGUs flagged', value: ready ? flagged : null, fmt: (v) => int(v), icon: 'flag', tone: GROUP_COLORS['Priority review'],
      sub: ready ? (
        <span className="kpi-split">
          <span><i style={{ background: GROUP_COLORS['Technical assistance'] }} />{int(lowSpending)} low spending</span>
          <span><i style={{ background: GROUP_COLORS['National support candidate'] }} />{int(needPriority)} national support</span>
          <span><i style={{ background: GROUP_COLORS['Reporting fix'] }} />{int(reporting)} traceability gap</span>
        </span>
      ) : 'loading…',
      help: `${pct(total ? flagged / total : null)} of ${int(total)} LGUs in ${scope} are flagged for review. Low spending = Priority review + Technical assistance. National support = high need with low SEF per learner. Traceability gap = all spending filed under General Administration or "Others" (a reporting issue; associations and flags do not establish inefficiency or wrongdoing).` },
    { label: 'Collection–spending gap', value: ready ? spendGap : null, fmt: (v) => php(v), icon: 'peso', tone: GROUP_COLORS['Technical assistance'],
      sub: 'repeated low spending · FY 2019–25',
      help: 'Same-year arithmetic difference (collected − spent) for Priority review and Technical assistance LGUs. Not a cash balance or amount available for reallocation.' },
    { label: 'Traceability gap', value: ready ? reporting : null, fmt: (v) => int(v), icon: 'eye', tone: GROUP_COLORS['National support candidate'],
      sub: 'LGUs in Reporting fix',
      help: 'All reported SEF spending is filed under General Administration or "Others", so school-level allocation cannot be traced. Never implies those costs are illegitimate.' },
    { label: 'Spending-to-collection ratio', value: spent, fmt: (v) => pct(v), icon: 'coins', tone: GROUP_COLORS['Reporting fix'],
      sub: `${scope} · FY 2019–25`,
      help: `Pooled SEF spending ÷ pooled SEF collections over valid years for cities & municipalities in ${scope}. Above 100% can be legitimate (carried-over balances).` },
    { label: 'Robust flags', value: robust, fmt: (v) => int(v), icon: 'shield', tone: '#4b6798',
      sub: 'top 10% across all 5 checks',
      help: 'LGUs flagged for review that remain in the top 10% of risk under the default setting and all five sensitivity checks: equal weights, spending-heavy, traceability-heavy, poverty-only need, and CV > 20% excluded.' },
  ]
  return <div className="kpi-row">{kpis.map((k, i) => <KpiCard key={k.label} k={k} i={i} />)}</div>
}

// ---------------------------------------------------------------- compact action-group card (stacked bar + 6 interactive rows)
export function ActionGroupsCard({ groups, active, onPick }: { groups: Group[] | null; active: string | null; onPick: (g: string | null) => void }) {
  const total = (groups ?? []).reduce((a, g) => a + g.count, 0)
  return (
    <div className="card action-groups-card">
      <div className="card-head">
        <div>
          <h2>Action groups</h2>
          <p className="muted small">Click a group to highlight &amp; filter</p>
        </div>
        {active && <button type="button" className="btn ghost sm" onClick={() => onPick(null)}>Clear</button>}
      </div>
      <div className="group-bar-wrap" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8, fontSize: '.88rem' }}>
          <span className="muted">Share of LGUs</span>
          <span style={{ fontFamily: 'var(--font-sans)', fontVariantNumeric: 'tabular-nums', fontWeight: 600, color: 'var(--text)' }}>
            {groups ? `${int(total)} LGUs` : '—'}
          </span>
        </div>
        {groups ? (
          <div
            className="group-bar"
            role="img"
            aria-label={`Action group distribution across ${int(total)} LGUs`}
            style={{ display: 'flex', height: 14, borderRadius: 4, overflow: 'hidden', gap: 2, background: 'var(--panel-2)' }}
          >
            {groups.filter((g) => g.count > 0).map((g) => {
              const share = total ? (g.count / total) * 100 : 0
              const isOn = active === g.group
              const dimmed = Boolean(active && !isOn)
              return (
                <button
                  key={g.group}
                  type="button"
                  onClick={() => onPick(isOn ? null : g.group)}
                  title={`${g.group}: ${int(g.count)} LGUs (${pct(total ? g.count / total : 0)}) · ${php(g.gap_php)} gap`}
                  aria-label={`${g.group}: ${int(g.count)} LGUs`}
                  style={{
                    width: `${share}%`,
                    minWidth: 3,
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    background: GROUP_COLORS[g.group],
                    opacity: dimmed ? 0.28 : 1,
                    transition: 'opacity .15s ease',
                  }}
                />
              )
            })}
          </div>
        ) : (
          <span className="skeleton" style={{ height: 10, width: '100%' }} />
        )}
      </div>
      <ul className="groups">
        {!groups && Array.from({ length: 6 }, (_, i) => (
          <li key={i}><span className="skeleton" style={{ height: 42, width: '100%' }} /></li>
        ))}
        {(groups ?? []).map((g) => {
          const isOn = active === g.group
          const dimmed = Boolean(active && !isOn)
          return (
            <li key={g.group}>
              <button
                type="button"
                className={`group-row${isOn ? ' on' : ''}`}
                style={{ ['--group-color' as string]: GROUP_COLORS[g.group], opacity: dimmed ? 0.78 : 1 }}
                onClick={() => onPick(isOn ? null : g.group)}
                aria-pressed={isOn}
              >
                <i className="dot" style={{ background: GROUP_COLORS[g.group] }} />
                <span className="g-text">
                  <b>{g.group}</b>
                  <small>{GROUP_PLAIN[g.group]}</small>
                </span>
                <span className="g-count" style={{ textAlign: 'right' }}>
                  {int(g.count)}
                  <small className="sub" style={{ fontWeight: 400 }}>{php(g.gap_php)} gap</small>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="source">BLGF SEF panel FY 2019–2025 · Associations and flags do not establish inefficiency or wrongdoing.</p>
    </div>
  )
}

// Backward-compatible aliases
export const GroupDonut = ActionGroupsCard
export const GroupGuide = ActionGroupsCard

// ---------------------------------------------------------------- horizontal bars: which regions need the most follow-up
const INSUFFICIENT_COLOR = '#7c899c'
const STACK_GROUPS = [...FLAGGED, 'Insufficient data']
const SHORT: Record<string, string> = {
  'Priority review': 'repeated low spending in a high-need area',
  'Technical assistance': 'repeated low spending',
  'National support candidate': 'spends, but low SEF per learner',
  'Reporting fix': "spending can't be traced",
  'Insufficient data': 'fewer than 5 of 7 valid years (verify data)',
}
const stackColor = (g: string) => (g === 'Insufficient data' ? INSUFFICIENT_COLOR : GROUP_COLORS[g])
export function RegionStack({ regions, selected, onPick, groupOrder }: { regions: RegionRow[] | null; selected: string | null; onPick: (c: string) => void; groupOrder: string[] }) {
  const view = useMemo(() => {
    if (!regions) return null
    const share = (r: RegionRow, g: string) => (r.action_group_counts?.[g] ?? 0) / Math.max(1, r.lgu_count)
    const orderGroups = groupOrder.filter((g) => STACK_GROUPS.includes(g))
    const groups = orderGroups.includes('Insufficient data') ? orderGroups : [...orderGroups, 'Insufficient data']
    const rows = regions.map((r) => ({
      r,
      name: r.region_short ?? r.region_name,
      flagged: FLAGGED.reduce((s, g) => s + share(r, g), 0),
      total: groups.reduce((s, g) => s + share(r, g), 0),
    })).sort((a, b) => b.total - a.total)
    const y = rows.map((x) => x.name)
    const data = groups.map((g) => ({
      type: 'bar', orientation: 'h', name: g, y, x: rows.map((x) => share(x.r, g)),
      customdata: rows.map((x) => [x.r.region_code, x.r.action_group_counts?.[g] ?? 0, x.r.lgu_count, SHORT[g]]),
      marker: { color: stackColor(g), opacity: rows.map((x) => (selected && x.r.region_code !== selected ? 0.3 : 1)) },
      hovertemplate: `<b>%{y}</b><br>%{customdata[1]} of %{customdata[2]} LGUs: ${g}<br><i>%{customdata[3]}</i><extra></extra>`,
    }))
    const topFlagged = [...rows].sort((a, b) => b.flagged - a.flagged)[0]
    const topGroup = topFlagged ? FLAGGED.reduce((best, g) => (share(topFlagged.r, g) > share(topFlagged.r, best) ? g : best), FLAGGED[0]) : null
    const prio = [...rows].sort((a, b) => share(b.r, 'Priority review') - share(a.r, 'Priority review'))[0]
    const insuff = [...rows].sort((a, b) => share(b.r, 'Insufficient data') - share(a.r, 'Insufficient data'))[0]
    const maxTotal = Math.max(0, ...rows.map((x) => x.total))
    return {
      groups,
      takeaway: topFlagged && topGroup && prio && insuff
        ? `${topFlagged.name} has the largest share of cities & municipalities flagged for follow-up (${pct(topFlagged.flagged)}), driven by ${SHORT[topGroup]}. Priority review is highest in ${prio.name} (${pct(share(prio.r, 'Priority review'))}); ${insuff.name} has ${pct(share(insuff.r, 'Insufficient data'))} insufficient data requiring verification.`
        : '',
      fig: {
        data,
        layout: {
          barmode: 'stack', height: rows.length * 23 + 50, margin: { l: 92, r: 52, t: 6, b: 24 },
          xaxis: { tickformat: '.0%', range: [0, Math.min(1.08, maxTotal + 0.14)], showgrid: true },
          yaxis: { autorange: 'reversed', automargin: true, tickfont: { size: 11.5 } },
          bargap: 0.28, showlegend: false,
          annotations: rows.map((x) => ({ x: x.total, y: x.name, text: pct(x.total), showarrow: false, xanchor: 'left', xshift: 5, font: { size: 11, color: C.text } })),
        },
      },
    }
  }, [regions, selected, groupOrder])
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Which regions need the most follow-up?</h2><p className="muted small">Share of each region's cities &amp; municipalities flagged or needing data verification. Click a bar to open the region.</p></div>
      </div>
      {view?.takeaway && <p className="takeaway">{view.takeaway}</p>}
      <ul className="plain-legend">
        {(view?.groups ?? STACK_GROUPS).map((g) => (
          <li key={g}><i className="dot" style={{ background: stackColor(g) }} /><b>{g}</b><span>{SHORT[g]}</span></li>
        ))}
      </ul>
      {view ? <Plot ariaLabel="Share of LGUs needing follow-up, by region" data={view.fig.data} layout={view.fig.layout}
        onClick={(p) => { const cd = p.customdata as [string, number] | undefined; if (cd) onPick(cd[0]) }} /> : <p className="muted">Loading…</p>}
      <p className="source">Source: BLGF SEF FY 2019–2025 · PSA 2023 · DepEd SY 2024–25 · Cities &amp; municipalities only.</p>
    </div>
  )
}

// ---------------------------------------------------------------- top priority mini table
export function TopTable({ rows, onRow, onAll, title }: { rows: LguRow[] | null; onRow: (p: string) => void; onAll: () => void; title: string }) {
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>{title}</h2><p className="muted small">Highest risk among peer LGUs.</p></div>
        <button className="btn ghost sm" onClick={onAll}>Full ranking</button>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>#</th><th>LGU</th><th>Action group</th><th className="num">Risk</th><th className="num" title="Spending-to-collection ratio, FY 2019–25">Spent ÷ coll.</th><th className="num" title="Traceability gap: share of spending reported under General Administration + Others">Untraceable</th></tr></thead>
          <tbody>
            {!rows && Array.from({ length: 6 }, (_, i) => (
              <tr key={`sk${i}`}>{Array.from({ length: 6 }, (_, j) => <td key={j}><span className="skeleton" style={{ height: 14, width: j === 1 ? '70%' : '50%' }} /></td>)}</tr>
            ))}
            {(rows ?? []).map((r) => (
              <tr key={r.psgc10} onClick={() => onRow(r.psgc10)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onRow(r.psgc10)}>
                <td className="num">{int(r.risk_rank)}</td>
                <td><span className="lgu-name">{r.name}</span><small className="sub">{r.province_name ?? r.region_name}</small></td>
                <td><span className="group-cell"><i className="dot" style={{ background: GROUP_COLORS[r.action_group] }} />{r.action_group}</span></td>
                <td className="num">
                  {r.risk == null
                    ? <span className="muted">—</span>
                    : <span className="risk-cell"><i style={{ width: `${r.risk * 100}%` }} /><span style={{ position: 'relative', zIndex: 1 }}>{num(r.risk, 2)}</span></span>}
                </td>
                <td className="num">{pct(r.pooled_ratio)}</td>
                <td className="num">{pct(r.untraceable_share_pooled)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="source">Source: BLGF SEF FY 2019–2025 · Peer-ranked within LGU type &amp; income class. Associations and flags do not establish inefficiency or wrongdoing.</p>
    </div>
  )
}
