import type { Context, Meta, RegionProfile as RegionProfileT, RegionRow, Setting } from '../api'
import { GROUP_COLORS, int, num, pct, php, signed, tagLabel } from '../format'
import type { LguRow } from '../api'
import { LGU_COLUMNS } from '../columns'

// ---------------------------------------------------------------- settings
type SettingsProps = {
  setting: Setting
  defaults: Setting
  onChange: (s: Setting) => void
  sensitivity: { spearman_vs_current: Record<string, number>; robust_count: number } | null
}

const SENS_LABELS: Record<string, string> = {
  equal: 'Equal weights',
  spending_heavy: 'Spending-heavy',
  traceability_heavy: 'Traceability-heavy',
  cv_gt_20_excluded: 'Unreliable poverty (CV > 20%) excluded',
  poverty_only: 'Need from poverty only',
}

export function SettingsPanel({ setting, defaults, onChange, sensitivity }: SettingsProps) {
  const set = (k: keyof Setting, v: number) => onChange({ ...setting, [k]: v })
  const total = setting.w_s + setting.w_t + setting.w_n + setting.w_v
  const slider = (k: keyof Setting, label: string, min: number, max: number, step: number, show: (v: number) => string) => (
    <label className="slider">
      <span>{label} <b>{show(setting[k])}</b></span>
      <input type="range" min={min} max={max} step={step} value={setting[k]} onChange={(e) => set(k, Number(e.target.value))} aria-label={label} />
    </label>
  )
  return (
    <div className="settings">
      <div className="settings-group">
        <h4>Risk weights</h4>
        {slider('w_s', 'Spending gap (S)', 0, 1, 0.05, (v) => (total ? pct(v / total) : '0%'))}
        {slider('w_t', 'Traceability gap (T)', 0, 1, 0.05, (v) => (total ? pct(v / total) : '0%'))}
        {slider('w_n', 'Need gap (N)', 0, 1, 0.05, (v) => (total ? pct(v / total) : '0%'))}
        {slider('w_v', 'Volatility (V)', 0, 1, 0.05, (v) => (total ? pct(v / total) : '0%'))}
        {total === 0 && <p className="warn">At least one weight must be above zero.</p>}
      </div>
      <div className="settings-group">
        <h4>Rule thresholds</h4>
        {slider('t', 'Low-year threshold T (spending ÷ collections)', 0.4, 0.9, 0.05, (v) => pct(v))}
        {slider('k', 'Low years K for "chronic"', 2, 7, 1, (v) => `${v} of 7`)}
        {slider('poverty_weight', 'Need score: poverty share', 0, 1, 0.05, (v) => `${pct(v)} poverty / ${pct(1 - v)} crowding`)}
        <button className="btn" onClick={() => onChange(defaults)}>Reset to defaults</button>
      </div>
      <div className="settings-group">
        <h4>Is the ranking stable?</h4>
        {sensitivity ? (
          <>
            <table className="mini">
              <tbody>
                {Object.entries(sensitivity.spearman_vs_current).map(([k, v]) => (
                  <tr key={k}><th>{SENS_LABELS[k] ?? k}</th><td>ρ = {num(v, 2)}</td></tr>
                ))}
              </tbody>
            </table>
            <p className="muted">Spearman rank agreement with the current setting. <b>{sensitivity.robust_count}</b> LGUs stay in the top 10% under every setting (robust flags).</p>
          </>
        ) : <p className="muted">Loading…</p>}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- context strip
export function ContextStrip({ ctx, place, loading }: { ctx: Context | null; place: string; loading: boolean }) {
  if (!ctx) return <div className="context-strip">Loading…</div>
  const w = ctx.setting.weights
  return (
    <div className="context-strip" aria-live="polite">
      <span><b>Showing:</b> {place}</span>
      <span><b>Window:</b> FY {ctx.setting.window[0]}–{ctx.setting.window[1]}</span>
      <span><b>T</b> {pct(ctx.setting.T)} · <b>K</b> {ctx.setting.K}</span>
      <span><b>Weights</b> S {w.S} · T {w.T} · N {w.N} · V {w.V}</span>
      <span><b>Need:</b> poverty 2023, SY 2024–25, SEF/learner FY 2022–24</span>
      <span className="muted">data {ctx.data_version.split('|').slice(0, 2).join(' · ')} · rules v{ctx.rule_version}{ctx.is_default_setting ? '' : ' · custom setting'}</span>
      {loading && <span className="spinner" aria-label="Recomputing">recomputing…</span>}
    </div>
  )
}

// ---------------------------------------------------------------- typology cards
type Card = { group: string; action: string; count: number; gap_php: number }
export function TypologyCards({ groups, active, onPick, disclaimer }: { groups: Card[] | null; active: string | null; onPick: (g: string | null) => void; disclaimer: string }) {
  if (!groups) return <div className="cards">Loading…</div>
  return (
    <div>
      <div className="cards">
        {groups.map((g) => (
          <button key={g.group} className={`card ${active === g.group ? 'active' : ''}`} style={{ borderTopColor: GROUP_COLORS[g.group] }}
            onClick={() => onPick(active === g.group ? null : g.group)} aria-pressed={active === g.group}>
            <span className="card-title">{g.group}</span>
            <span className="card-count">{int(g.count)}</span>
            <span className="card-gap">{php(g.gap_php)} collection–spending gap</span>
            <span className="card-action">{g.action}</span>
          </button>
        ))}
      </div>
      <p className="disclaimer">{disclaimer} Click a card to filter the table and map.</p>
    </div>
  )
}

// ---------------------------------------------------------------- region table
type RegionTableProps = { rows: RegionRow[] | null; selected: string | null; onPick: (code: string | null) => void; sort: string; desc: boolean; onSort: (c: string) => void }
const REGION_COLS: { key: keyof RegionRow; label: string; fmt: (v: never) => string }[] = [
  { key: 'pooled_ratio', label: 'Pooled ratio', fmt: (v: number) => num(v, 2) },
  { key: 'pct_chronic', label: '% chronic', fmt: (v: number) => pct(v) },
  { key: 'untraceable_share_pooled', label: 'Untraceable', fmt: (v: number) => pct(v) },
  { key: 'gap_php_total', label: 'Gap PHP', fmt: (v: number) => php(v) },
  { key: 'median_risk', label: 'Median risk', fmt: (v: number) => num(v, 2) },
  { key: 'need_gap', label: 'Need gap', fmt: (v: number) => signed(v) },
  { key: 'functional_literacy_pct', label: 'Literacy 2024', fmt: (v: number) => (v == null ? '—' : `${num(v, 1)}%`) },
  { key: 'poverty_incidence_pct', label: 'Poverty 2023', fmt: (v: number) => (v == null ? '—' : `${num(v, 1)}%`) },
  { key: 'learners_per_school', label: 'Learners/school', fmt: (v: number) => num(v, 0) },
  { key: 'gaa_per_learner_php', label: 'GAA/learner', fmt: (v: number) => php(v) },
]
export function RegionTable({ rows, selected, onPick, sort, desc, onSort }: RegionTableProps) {
  if (!rows) return <p>Loading…</p>
  const sorted = [...rows].sort((a, b) => {
    const x = a[sort as keyof RegionRow] as number | string | null, y = b[sort as keyof RegionRow] as number | string | null
    if (x == null) return 1
    if (y == null) return -1
    return (x < y ? -1 : x > y ? 1 : 0) * (desc ? -1 : 1)
  })
  return (
    <div className="table-wrap">
      <table className="data">
        <thead>
          <tr>
            <th onClick={() => onSort('region_code')} className="sortable">Region</th>
            <th>Priority / TA / National / Reporting</th>
            {REGION_COLS.map((c) => (
              <th key={c.key} className="sortable num" onClick={() => onSort(c.key)}>{c.label}{sort === c.key ? (desc ? ' ▼' : ' ▲') : ''}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r) => (
            <tr key={r.region_code} className={selected === r.region_code ? 'selected' : ''} onClick={() => onPick(selected === r.region_code ? null : r.region_code)} tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && onPick(r.region_code)}>
              <td>{r.region_short ?? r.region_name}</td>
              <td>{['Priority review', 'Technical assistance', 'National support candidate', 'Reporting fix'].map((g) => r.action_group_counts?.[g] ?? 0).join(' / ')}</td>
              {REGION_COLS.map((c) => <td key={c.key} className="num">{c.fmt(r[c.key] as never)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="source">Cities and municipalities only (province governments listed separately). Literacy: PSA FLEMMS 2024, population 10–64, regional only. GAA: FY 2024 DepEd OSEC; VI, VII and NIR share one combined value (no NIR tag). Window FY as in the context strip.</p>
    </div>
  )
}

// ---------------------------------------------------------------- region profile
export function RegionProfile({ r, onLgu, onClear }: { r: RegionProfileT; onLgu: (p: string) => void; onClear: () => void }) {
  const s = r.summary
  return (
    <div className="region-profile">
      <div className="profile-head">
        <div>
          <p className="eyebrow">Regional profile</p>
          <h2>{s.region_short ?? s.region_name}</h2>
          <p className="muted">{s.region_name} · {int(s.lgu_count)} cities and municipalities</p>
        </div>
        <button className="btn" onClick={onClear}>Show all regions</button>
      </div>
      <div className="kpis">
        <div><span>Pooled spending-to-collection ratio</span><b>{num(s.pooled_ratio, 2)}</b></div>
        <div><span>Chronic (share of eligible)</span><b>{pct(s.pct_chronic)}</b></div>
        <div><span>Untraceable share</span><b>{pct(s.untraceable_share_pooled)}</b></div>
        <div><span>Collection–spending gap</span><b>{php(s.gap_php_total)}</b></div>
        <div><span>Regional Need gap</span><b>{signed(s.need_gap)}</b><small>incl. low literacy</small></div>
        <div><span>Functional literacy 2024</span><b>{s.functional_literacy_pct == null ? '—' : `${num(s.functional_literacy_pct, 1)}%`}</b></div>
      </div>
      <div className="group-counts">
        {Object.entries(r.action_group_counts).map(([g, c]) => (
          <span key={g} className="pill" style={{ background: GROUP_COLORS[g] }}>{g}: {c}</span>
        ))}
      </div>
      <h3>Highest-risk cities and municipalities</h3>
      <ol className="toplist">
        {r.top_lgus.map((l) => (
          <li key={l.psgc10}><button className="link" onClick={() => onLgu(l.psgc10)}>{l.name}</button>, {l.province_name} — risk {num(l.risk, 2)} · <span style={{ color: GROUP_COLORS[l.action_group] }}>{l.action_group}</span></li>
        ))}
      </ol>
      {r.province_governments.length > 0 && (
        <>
          <h3>Province governments (own peer group, not added to towns)</h3>
          <ul className="toplist">
            {r.province_governments.map((l) => (
              <li key={l.psgc10}><button className="link" onClick={() => onLgu(l.psgc10)}>{l.name}</button> — {l.action_group}, pooled ratio {num(l.pooled_ratio, 2)}</li>
            ))}
          </ul>
        </>
      )}
      <p className="source">Context: PSA FLEMMS 2024 literacy, PSA 2023 regional poverty, DepEd enrolment SY 2024–25, BLGF SEF. {s.nir_status ? `GAA note: ${s.nir_status}.` : ''}</p>
    </div>
  )
}

// ---------------------------------------------------------------- LGU table

type TableProps = {
  rows: LguRow[] | null
  total: number
  sort: string
  desc: boolean
  onSort: (c: string) => void
  onRow: (psgc: string) => void
  selected: string | null
  page: number
  pageSize: number
  onPage: (p: number) => void
}
export function LguTable({ rows, total, sort, desc, onSort, onRow, selected, page, pageSize, onPage }: TableProps) {
  if (!rows) return <p>Loading…</p>
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              {LGU_COLUMNS.map((c) => (
                <th key={c.key} className={`sortable ${c.num ? 'num' : ''}`} onClick={() => onSort(c.key)} scope="col">
                  {c.label}{sort === c.key ? (desc ? ' ▼' : ' ▲') : ''}
                </th>
              ))}
              <th>Tags</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.psgc10} className={selected === r.psgc10 ? 'selected' : ''} onClick={() => onRow(r.psgc10)} tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onRow(r.psgc10)}>
                {LGU_COLUMNS.map((c) => (
                  <td key={c.key} className={c.num ? 'num' : ''}>
                    {c.key === 'action_group'
                      ? <span className="pill sm" style={{ background: GROUP_COLORS[r.action_group] }}>{r.action_group}</span>
                      : c.fmt ? c.fmt(r) : String(r[c.key] ?? '—')}
                  </td>
                ))}
                <td>{(r.secondary_tags ?? []).map((t) => <span key={t} className="tag sm">{tagLabel(t)}</span>)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={LGU_COLUMNS.length + 1} className="muted">No LGUs match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="pager">
        <button className="btn" disabled={page === 0} onClick={() => onPage(page - 1)}>‹ Prev</button>
        <span>Page {page + 1} of {pages} · {int(total)} LGUs</span>
        <button className="btn" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>Next ›</button>
      </div>
    </>
  )
}

export function MethodNote({ meta }: { meta: Meta }) {
  return (
    <details className="method">
      <summary>About this method, sources and wording</summary>
      <ul>
        {Object.entries(meta.method).filter(([k]) => k !== 'typology_order').map(([k, v]) => <li key={k}><b>{k}</b>: {String(v)}</li>)}
      </ul>
      <p><b>Action groups</b> (checked in order): {meta.action_groups.map((g) => `${g.group} — ${g.action}`).join('; ')}.</p>
      <p><b>Wording:</b> "spending-to-collection ratio" (not budget utilization), "collection–spending gap" (not idle funds), "flagged for review" (never corruption). The data have collections and expenditures only, no approved budgets or balances.</p>
      <p><b>Sources:</b> BLGF SEF panel FY 2009–2025 (validated against BLGF SRE); PSA PSGC 3Q 2026; PSA 2023 city/municipal poverty estimates and PSA HUC/regional series; DepEd school enrolment SY 2024–25; PSA FLEMMS 2024; BetterGov DepEd GAA FY 2024; map boundaries: faeldon/philippines-json-maps (PSGC 3Q 2026, MIT).</p>
      <p className="disclaimer">{meta.disclaimer}</p>
    </details>
  )
}
