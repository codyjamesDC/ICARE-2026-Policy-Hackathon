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
  return (
    <div className="kpi-wrap" style={{ ['--tone' as string]: k.tone, ['--i' as string]: i }}>
    <div className="kpi" tabIndex={0} aria-describedby={`kpi-how-${i}`}>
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
    <div className="kpi-how" id={`kpi-how-${i}`} role="tooltip">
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
  const underspend = cnt('Priority review') + cnt('Technical assistance')
  const underfunded = cnt('National support candidate')
  const spent = useMemo(() => {
    if (!regions?.length) return null
    const r = regions as (RegionRow & { total_collections_window_php?: number; total_spending_window_php?: number })[]
    const c = r.reduce((a, x) => a + (x.total_collections_window_php ?? 0), 0)
    const s = r.reduce((a, x) => a + (x.total_spending_window_php ?? 0), 0)
    return c ? s / c : null
  }, [regions])
  const ready = groups !== null
  const kpis: Kpi[] = [
    { label: 'LGUs flagged', value: ready ? flagged : null, fmt: (v) => int(v), icon: 'flag', tone: '#ff5a4f',
      sub: ready ? (
        <span className="kpi-split">
          <span><i style={{ background: GROUP_COLORS['Technical assistance'] }} />{int(underspend)} underspend</span>
          <span><i style={{ background: GROUP_COLORS['National support candidate'] }} />{int(underfunded)} underfunded</span>
          <span><i style={{ background: GROUP_COLORS['Reporting fix'] }} />{int(reporting)} reporting only</span>
        </span>
      ) : 'loading…',
      help: `${pct(total ? flagged / total : null)} of ${int(total)} LGUs in ${scope}. Underspend = Priority review + Technical assistance (repeatedly spend little of what they collect). Underfunded = National support candidates (spend what they collect, but too little per learner). Reporting only = all spending filed as admin/"Others"; a reporting issue, not proof of misuse.` },
    { label: 'Collected but not spent', value: ready ? spendGap : null, fmt: (v) => php(v), icon: 'peso', tone: '#f2a541',
      sub: 'repeated low spenders · FY 2019–25',
      help: 'Sum of (collected − spent) in each valid year, for Priority review and Technical assistance LGUs only. Not idle funds: unspent SEF can carry over and be spent later.' },
    { label: 'Spending untraceable', value: ready ? reporting : null, fmt: (v) => int(v), icon: 'eye', tone: '#3b82f6',
      sub: 'LGUs in the Reporting fix group',
      help: 'All of their SEF spending is reported under General Administration or "Others", so none of it can be traced to elementary or secondary schools.' },
    { label: 'Share of SEF spent', value: spent, fmt: (v) => pct(v), icon: 'coins', tone: '#00bf63',
      sub: 'cities & municipalities · FY 2019–25',
      help: 'Total SEF spending ÷ total SEF collections over valid years. Above 100% in a year means the LGU also spent balances from earlier years.' },
    { label: 'Robust flags', value: robust, fmt: (v) => int(v), icon: 'shield', tone: '#7aa7ff',
      sub: 'the most defensible flags',
      help: 'LGUs that stay in the top 10% of risk under the default setting and all five alternatives: equal weights, spending-heavy, traceability-heavy, poverty-only need, and unreliable poverty estimates removed.' },
  ]
  return <div className="kpi-row">{kpis.map((k, i) => <KpiCard key={k.label} k={k} i={i} />)}</div>
}

// ---------------------------------------------------------------- action-group donut (compact: donut beside its legend)
export function GroupDonut({ groups, active, onPick }: { groups: Group[] | null; active: string | null; onPick: (g: string | null) => void }) {
  const total = (groups ?? []).reduce((a, g) => a + g.count, 0)
  const fig = useMemo(() => {
    if (!groups) return null
    return {
      data: [{
        type: 'pie', hole: 0.7, sort: false, direction: 'clockwise',
        labels: groups.map((g) => g.group), values: groups.map((g) => g.count),
        marker: { colors: groups.map((g) => (active && active !== g.group ? '#1a2740' : GROUP_COLORS[g.group])), line: { color: C.panel, width: 2 } },
        textinfo: 'none', hovertemplate: '%{label}: %{value} LGUs (%{percent})<extra></extra>',
      }],
      layout: {
        height: 168, width: 168, margin: { l: 0, r: 0, t: 0, b: 0 }, showlegend: false,
        annotations: [{ text: `<b style="font-size:20px;color:${C.text}">${int(total)}</b><br><span style="font-size:10px">LGUs</span>`, showarrow: false, font: { color: C.muted } }],
      },
    }
  }, [groups, active, total])
  return (
    <div className="card donut-card">
      <div className="card-head">
        <div><h2>Action groups</h2><p className="muted small">One suggested follow-up per LGU. Click to filter.</p></div>
        {active && <button className="btn ghost sm" onClick={() => onPick(null)}>Clear</button>}
      </div>
      <div className="donut-wrap">
        <div className="donut">
          {fig ? <Plot ariaLabel="Action groups donut" data={fig.data} layout={fig.layout} onClick={(p) => p && onPick(String((p as { label?: string }).label ?? ''))} />
            : <span className="skeleton" style={{ width: 150, height: 150, borderRadius: '50%', margin: 9 }} />}
        </div>
        <ul className="legend-list">
          {(groups ?? []).map((g) => (
            <li key={g.group}>
              <button className={active === g.group ? 'on' : ''} onClick={() => onPick(active === g.group ? null : g.group)} title={GROUP_PLAIN[g.group]}>
                <i className="dot" style={{ background: GROUP_COLORS[g.group] }} />
                <span>{g.group}</span>
                <b>{int(g.count)}</b>
                <em>{total ? pct(g.count / total) : ''}</em>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- what each flagged group means and what to do
export function GroupGuide({ groups, active, onPick }: { groups: Group[] | null; active: string | null; onPick: (g: string | null) => void }) {
  const rows = (groups ?? []).filter((g) => FLAGGED.includes(g.group))
  return (
    <div className="card guide-card">
      <div className="card-head"><div><h2>What to do</h2><p className="muted small">Each flagged group and its suggested follow-up.</p></div></div>
      <ul className="guide">
        {!groups && Array.from({ length: 4 }, (_, i) => <li key={i}><span className="skeleton" style={{ height: 44, width: '100%' }} /></li>)}
        {rows.map((g) => (
          <li key={g.group}>
            <button className={active === g.group ? 'on' : ''} style={{ ['--tone' as string]: GROUP_COLORS[g.group] }}
              onClick={() => onPick(active === g.group ? null : g.group)}>
              <span className="guide-top"><b>{g.group}</b><em>{int(g.count)} LGUs</em></span>
              <span className="guide-why">{GROUP_PLAIN[g.group]}</span>
              <span className="guide-act">→ {g.action}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ---------------------------------------------------------------- horizontal bars: which regions need the most follow-up
const SHORT: Record<string, string> = {
  'Priority review': 'underspends in a needy area',
  'Technical assistance': 'underspends',
  'National support candidate': 'spends, but too little per learner',
  'Reporting fix': "spending can't be traced",
}
export function RegionStack({ regions, selected, onPick, groupOrder }: { regions: RegionRow[] | null; selected: string | null; onPick: (c: string) => void; groupOrder: string[] }) {
  const view = useMemo(() => {
    if (!regions) return null
    const share = (r: RegionRow, g: string) => (r.action_group_counts?.[g] ?? 0) / Math.max(1, r.lgu_count)
    const rows = regions.map((r) => ({ r, name: r.region_short ?? r.region_name, total: FLAGGED.reduce((s, g) => s + share(r, g), 0) }))
      .sort((a, b) => b.total - a.total)
    const groups = groupOrder.filter((g) => FLAGGED.includes(g))
    const y = rows.map((x) => x.name)
    const data = groups.map((g) => ({
      type: 'bar', orientation: 'h', name: g, y, x: rows.map((x) => share(x.r, g)),
      customdata: rows.map((x) => [x.r.region_code, x.r.action_group_counts?.[g] ?? 0, x.r.lgu_count, SHORT[g]]),
      marker: { color: GROUP_COLORS[g], opacity: rows.map((x) => (selected && x.r.region_code !== selected ? 0.3 : 1)) },
      hovertemplate: `<b>%{y}</b><br>%{customdata[1]} of %{customdata[2]} LGUs: ${g}<br><i>%{customdata[3]}</i><extra></extra>`,
    }))
    const top = rows[0]
    const topGroup = top ? groups.reduce((best, g) => (share(top.r, g) > share(top.r, best) ? g : best), groups[0]) : null
    const prio = [...rows].sort((a, b) => share(b.r, 'Priority review') - share(a.r, 'Priority review'))[0]
    const low = rows[rows.length - 1]
    return {
      takeaway: top && topGroup && prio && low
        ? `${top.name} has the largest share of cities & municipalities needing follow-up (${pct(top.total)}), mostly because ${SHORT[topGroup]}. Priority review cases are most common in ${prio.name} (${pct(share(prio.r, 'Priority review'))}); ${low.name} has the fewest flags overall (${pct(low.total)}).`
        : '',
      fig: {
        data,
        layout: {
          barmode: 'stack', height: rows.length * 23 + 50, margin: { l: 92, r: 46, t: 6, b: 24 },
          xaxis: { tickformat: '.0%', range: [0, Math.min(1, Math.max(...rows.map((x) => x.total)) + 0.12)], showgrid: true },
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
        <div><h2>Which regions need the most follow-up?</h2><p className="muted small">Share of each region's cities & municipalities in a flagged group. Click a bar to open the region.</p></div>
      </div>
      {view?.takeaway && <p className="takeaway">{view.takeaway}</p>}
      <ul className="plain-legend">
        {groupOrder.filter((g) => FLAGGED.includes(g)).map((g) => (
          <li key={g}><i className="dot" style={{ background: GROUP_COLORS[g] }} /><b>{g}</b><span>{SHORT[g]}</span></li>
        ))}
      </ul>
      {view ? <Plot ariaLabel="Share of LGUs needing follow-up, by region" data={view.fig.data} layout={view.fig.layout}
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
