import { useMemo, type ReactNode } from 'react'
import Plot from '../Plot'
import type { LguRow, RegionRow } from '../api'
import { GROUP_COLORS, GROUP_PLAIN, int, num, pct, php } from '../format'
import { useCountUp } from '../hooks'
import { C } from '../theme'

type Group = { group: string; action: string; count: number; gap_php: number }
const FLAGGED = ['Priority review', 'Technical assistance', 'National support candidate', 'Reporting fix']
const SPENDING = ['Priority review', 'Technical assistance']

// ---------------------------------------------------------------- section wrapper
export function Section({ step, title, sub, children }: { step: number; title: string; sub: string; children: ReactNode }) {
  return (
    <section className="section reveal">
      <header className="section-head">
        <span className="step">{step}</span>
        <div><h2>{title}</h2><p>{sub}</p></div>
      </header>
      {children}
    </section>
  )
}

// ---------------------------------------------------------------- KPI cards
type Kpi = { label: string; value: number | null; fmt: (v: number) => string; sub: string; icon: string; tone: string; help: string }

const KPI_ICONS: Record<string, string> = {
  flag: 'M5 21V4m0 0h11l-2 4 2 4H5',
  peso: 'M7 20V4h6a4 4 0 010 8H7m-3-5h12M4 10h12',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10 3a3 3 0 100-6 3 3 0 000 6zM3 3l18 18',
  coins: 'M12 3c4.4 0 8 1.3 8 3s-3.6 3-8 3-8-1.3-8-3 3.6-3 8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zm-3 9l2 2 4-4',
}

function KpiCard({ k, i }: { k: Kpi; i: number }) {
  const v = useCountUp(k.value)
  return (
    <div className="kpi" style={{ ['--tone' as string]: k.tone, ['--i' as string]: i }} title={k.help}>
      <div className="kpi-top">
        <span className="kpi-icon">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={KPI_ICONS[k.icon]} /></svg>
        </span>
        <span className="kpi-label">{k.label}</span>
      </div>
      {v == null ? <span className="skeleton kpi-skel" /> : <b>{k.fmt(v)}</b>}
      <small>{k.sub}</small>
    </div>
  )
}

export function KpiRow({ groups, robust, regions, scope }: { groups: Group[] | null; robust: number | null; regions: RegionRow[] | null; scope: string }) {
  const g = groups ?? []
  const flagged = g.filter((x) => FLAGGED.includes(x.group)).reduce((a, x) => a + x.count, 0)
  const total = g.reduce((a, x) => a + x.count, 0)
  const spendGap = g.filter((x) => SPENDING.includes(x.group)).reduce((a, x) => a + x.gap_php, 0)
  const reporting = g.find((x) => x.group === 'Reporting fix')?.count ?? 0
  const spent = useMemo(() => {
    if (!regions?.length) return null
    const r = regions as (RegionRow & { total_collections_window_php?: number; total_spending_window_php?: number })[]
    const c = r.reduce((a, x) => a + (x.total_collections_window_php ?? 0), 0)
    const s = r.reduce((a, x) => a + (x.total_spending_window_php ?? 0), 0)
    return c ? s / c : null
  }, [regions])
  const ready = groups !== null
  const kpis: Kpi[] = [
    { label: 'LGUs flagged for follow-up', value: ready ? flagged : null, fmt: (v) => int(v), icon: 'flag', tone: '#ff5a4f',
      sub: ready ? `${pct(total ? flagged / total : null)} of ${int(total)} LGUs · ${scope}` : 'loading…',
      help: 'LGUs in Priority review, Technical assistance, National support candidate or Reporting fix' },
    { label: 'Collected but not spent', value: ready ? spendGap : null, fmt: (v) => php(v), icon: 'peso', tone: '#f2a541',
      sub: 'same-year gap of repeated low spenders, FY 2019–25 total',
      help: 'Sum of (collected − spent) in valid years for Priority review + Technical assistance LGUs. Not idle funds: some may be spent later.' },
    { label: 'Spending untraceable', value: ready ? reporting : null, fmt: (v) => int(v), icon: 'eye', tone: '#a78bfa',
      sub: 'LGUs reporting 100% as admin / "others"', help: 'Reporting fix group: no spending reported by school level' },
    { label: 'Share of SEF spent', value: spent, fmt: (v) => pct(v), icon: 'coins', tone: '#2dd4bf',
      sub: 'all cities & municipalities, FY 2019–25', help: 'Total spending ÷ total collections over valid years' },
    { label: 'Robust flags', value: robust, fmt: (v) => int(v), icon: 'shield', tone: '#4ea8de',
      sub: 'top 10% under every weight setting', help: 'LGUs that stay in the top 10% of risk under all five sensitivity settings' },
  ]
  return <div className="kpi-row">{kpis.map((k, i) => <KpiCard key={k.label} k={k} i={i} />)}</div>
}

// ---------------------------------------------------------------- action-group donut
export function GroupDonut({ groups, active, onPick }: { groups: Group[] | null; active: string | null; onPick: (g: string | null) => void }) {
  const fig = useMemo(() => {
    if (!groups) return null
    const total = groups.reduce((a, g) => a + g.count, 0)
    return {
      data: [{
        type: 'pie', hole: 0.72, sort: false, direction: 'clockwise',
        labels: groups.map((g) => g.group), values: groups.map((g) => g.count),
        marker: { colors: groups.map((g) => (active && active !== g.group ? '#1f2a36' : GROUP_COLORS[g.group])), line: { color: C.panel, width: 2 } },
        textinfo: 'none', hovertemplate: '%{label}: %{value} LGUs (%{percent})<extra></extra>',
      }],
      layout: {
        height: 210, margin: { l: 0, r: 0, t: 0, b: 0 }, showlegend: false,
        annotations: [{ text: `<b style="font-size:22px;color:${C.text}">${int(total)}</b><br><span style="font-size:11px">LGUs</span>`, showarrow: false, font: { color: C.muted } }],
      },
    }
  }, [groups, active])
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Action groups</h2><p className="muted small">One suggested follow-up per LGU. Click to filter.</p></div>
        {active && <button className="btn ghost sm" onClick={() => onPick(null)}>Clear</button>}
      </div>
      <div className="donut-wrap">
        <div className="donut">{!fig && <span className="skeleton" style={{ width: 180, height: 180, borderRadius: '50%', margin: '15px auto' }} />}{fig ? <Plot ariaLabel="Action groups donut" data={fig.data} layout={fig.layout} onClick={(p) => p && onPick(String((p as { label?: string }).label ?? ''))} /> : null}</div>
        <ul className="legend-list">
          {(groups ?? []).map((g) => (
            <li key={g.group}>
              <button className={active === g.group ? 'on' : ''} onClick={() => onPick(active === g.group ? null : g.group)} title={GROUP_PLAIN[g.group]}>
                <i className="dot" style={{ background: GROUP_COLORS[g.group] }} />
                <span>{g.group}</span>
                <b>{int(g.count)}</b>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- stacked bar: groups by region
export function RegionStack({ regions, selected, onPick, groupOrder }: { regions: RegionRow[] | null; selected: string | null; onPick: (c: string) => void; groupOrder: string[] }) {
  const fig = useMemo(() => {
    if (!regions) return null
    const rows = [...regions].sort((a, b) => {
      const fa = FLAGGED.reduce((s, g) => s + (a.action_group_counts?.[g] ?? 0), 0) / Math.max(1, a.lgu_count)
      const fb = FLAGGED.reduce((s, g) => s + (b.action_group_counts?.[g] ?? 0), 0) / Math.max(1, b.lgu_count)
      return fb - fa
    })
    const x = rows.map((r) => r.region_short ?? r.region_name)
    return {
      data: groupOrder.filter((g) => FLAGGED.includes(g)).map((g) => ({
        type: 'bar', name: g, x, y: rows.map((r) => (r.action_group_counts?.[g] ?? 0) / Math.max(1, r.lgu_count)),
        customdata: rows.map((r) => [r.region_code, r.action_group_counts?.[g] ?? 0]),
        marker: { color: GROUP_COLORS[g], opacity: rows.map((r) => (selected && r.region_code !== selected ? 0.35 : 1)) },
        hovertemplate: `%{x} · ${g}: %{customdata[1]} LGUs (%{y:.0%})<extra></extra>`,
      })),
      layout: {
        barmode: 'stack', height: 330, margin: { l: 40, r: 10, t: 46, b: 64 },
        yaxis: { tickformat: '.0%' }, xaxis: { tickangle: -40 },
        legend: { orientation: 'h', y: 1.02, x: 0, yanchor: 'bottom', font: { size: 11 } }, bargap: 0.35,
      },
    }
  }, [regions, selected, groupOrder])
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Follow-up needs by region</h2><p className="muted small">Share of each region's cities & municipalities in each action group. Click a bar to open the region.</p></div>
      </div>
      {fig ? <Plot ariaLabel="Action groups by region" data={fig.data} layout={fig.layout}
        onClick={(p) => { const cd = p.customdata as [string, number] | undefined; if (cd) onPick(cd[0]) }} /> : <p className="muted">Loading…</p>}
    </div>
  )
}

// ---------------------------------------------------------------- top priority mini table
export function TopTable({ rows, onRow, onAll, title }: { rows: LguRow[] | null; onRow: (p: string) => void; onAll: () => void; title: string }) {
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>{title}</h2><p className="muted small">Highest risk among similar LGUs.</p></div>
        <button className="btn ghost sm" onClick={onAll}>View full ranking →</button>
      </div>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th>#</th><th>LGU</th><th>Action group</th><th className="num">Risk</th><th className="num" title="Spending ÷ collections, FY 2019–25">Spent ÷ coll.</th><th className="num" title="Share of spending reported as admin / others">Untraceable</th></tr></thead>
          <tbody>
            {!rows && Array.from({ length: 6 }, (_, i) => (
              <tr key={`sk${i}`}>{Array.from({ length: 6 }, (_, j) => <td key={j}><span className="skeleton" style={{ height: 14, width: j === 1 ? '70%' : '50%' }} /></td>)}</tr>
            ))}
            {(rows ?? []).map((r) => (
              <tr key={r.psgc10} onClick={() => onRow(r.psgc10)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onRow(r.psgc10)}>
                <td className="num">{int(r.risk_rank)}</td>
                <td><span className="lgu-name">{r.name}</span><small className="sub">{r.province_name ?? r.region_name}</small></td>
                <td><span className="group-cell"><i className="dot" style={{ background: GROUP_COLORS[r.action_group] }} />{r.action_group}</span></td>
                <td className="num"><span className="risk-cell"><i style={{ width: `${(r.risk ?? 0) * 100}%` }} />{num(r.risk, 2)}</span></td>
                <td className="num">{pct(r.pooled_ratio)}</td>
                <td className="num">{pct(r.untraceable_share_pooled)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
