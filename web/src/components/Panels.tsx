import { useMemo, useState } from 'react'
import Plot from '../Plot'
import type { ActionPrompt, LguRow, Meta, RegionProfile as RegionProfileT, RegionRow, Setting } from '../api'
import { LGU_COLUMNS } from '../columns'
import { GROUP_COLORS, GROUP_PLAIN, int, num, pct, php, signed, tagLabel } from '../format'
import { C, SCALE } from '../theme'

const MANDATORY_DISCLAIMER = 'Associations and flags do not establish inefficiency or wrongdoing.'

// ================================================================= settings drawer
const SENS_LABELS: Record<string, string> = {
  equal: 'Equal weights',
  spending_heavy: 'Spending-heavy',
  traceability_heavy: 'Traceability-heavy',
  cv_gt_20_excluded: 'Drop unreliable poverty data',
  poverty_only: 'Need from poverty only',
}

type SettingsProps = {
  setting: Setting
  defaults: Setting
  onChange: (s: Setting) => void
  onClose: () => void
  sensitivity: { spearman_vs_current: Record<string, number>; robust_count: number } | null
}

export function SettingsDrawer({ setting, defaults, onChange, onClose, sensitivity }: SettingsProps) {
  const set = (k: keyof Setting, v: number) => onChange({ ...setting, [k]: v })
  const total = setting.w_s + setting.w_t + setting.w_n + setting.w_v
  const share = (v: number) => (total ? pct(v / total) : '0%')
  const slider = (k: keyof Setting, label: string, hint: string, min: number, max: number, step: number, show: (v: number) => string) => (
    <label className="slider">
      <span className="slider-top"><span>{label}</span><b>{show(setting[k])}</b></span>
      <input type="range" min={min} max={max} step={step} value={setting[k]} onChange={(e) => set(k, Number(e.target.value))} aria-label={label} />
      <small>{hint}</small>
    </label>
  )
  return (
    <aside className="drawer" role="dialog" aria-label="Settings">
      <div className="drawer-head">
        <div><p className="eyebrow">Parameters</p><h2>Adjust the method</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close settings">✕</button>
      </div>
      <p className="muted small">Every change is recomputed on the server; the map, groups, table, and profiles update together.</p>

      <h4>Component weights</h4>
      {slider('w_s', 'Spending', 'spends little of what it collects', 0, 1, 0.05, share)}
      {slider('w_t', 'Traceability', 'spending not reported by school level', 0, 1, 0.05, share)}
      {slider('w_n', 'Need', 'high need, little SEF per learner', 0, 1, 0.05, share)}
      {slider('w_v', 'Year-to-year swings', 'spending-to-collection ratio varies across years', 0, 1, 0.05, share)}
      {total === 0 && <p className="warn">At least one weight must be above zero.</p>}

      <h4>Thresholds &amp; need mix</h4>
      {slider('t', 'Low-year threshold (T)', 'a year counts as low when spending-to-collection ratio is below T', 0.4, 0.9, 0.05, (v) => pct(v))}
      {slider('k', 'Low years for chronic (K)', 'minimum low years (with ≥ 5 valid years) to flag chronic', 2, 7, 1, (v) => `${v} of 7`)}
      {slider('poverty_weight', 'Need: poverty vs crowding', 'mix of 2023 poverty and SY 2024–25 learners per school', 0, 1, 0.05, (v) => `${pct(v)} / ${pct(1 - v)}`)}
      <button className="btn ghost" onClick={() => onChange(defaults)}>Reset to defaults</button>

      <h4>Rank stability (sensitivity)</h4>
      {sensitivity ? (
        <>
          <div className="stab">
            {Object.entries(sensitivity.spearman_vs_current).map(([k, v]) => (
              <div key={k} className="stab-row">
                <span>{SENS_LABELS[k] ?? k}</span>
                <div className="bar"><i style={{ width: `${Math.max(0, v) * 100}%` }} /></div>
                <b>{num(v, 2)}</b>
              </div>
            ))}
          </div>
          <p className="muted small">Spearman ρ rank agreement vs the current setting. <b>{int(sensitivity.robust_count)}</b> LGUs remain in the top 10% across all settings.</p>
        </>
      ) : <p className="muted">Loading…</p>}
    </aside>
  )
}

// ================================================================= region side card
export function RegionPanel({ r, onLgu, onClear, disclaimer }: { r: RegionProfileT; onLgu: (p: string) => void; onClear: () => void; disclaimer?: string }) {
  const s = r.summary
  const flagged = ['Priority review', 'Technical assistance', 'National support candidate', 'Reporting fix']
  return (
    <div className="card side-card">
      <div className="side-head">
        <div><p className="eyebrow">Region · cities &amp; municipalities</p><h2>{s.region_short ?? s.region_name}</h2></div>
        <button className="btn ghost sm" onClick={onClear}>All regions</button>
      </div>
      <div className="stats">
        <div><b>{pct(s.pooled_ratio)}</b><span>spending-to-collection ratio</span></div>
        <div><b>{pct(s.untraceable_share_pooled)}</b><span>untraceable spending</span></div>
        <div><b>{pct(s.pct_chronic)}</b><span>chronic low-spending LGUs</span></div>
        <div><b>{php(s.gap_php_total)}</b><span>collection–spending gap</span></div>
        <div><b>{num(s.median_risk, 2)}</b><span>median peer risk</span></div>
        <div><b>{s.functional_literacy_pct == null ? '—' : `${num(s.functional_literacy_pct, 1)}%`}</b><span>functional literacy (2024)</span></div>
      </div>
      <div className="mini-groups">
        {flagged.map((g) => (
          <span key={g}><i className="dot" style={{ background: GROUP_COLORS[g] }} />{g} <b>{r.action_group_counts[g] ?? 0}</b></span>
        ))}
      </div>
      <h3 className="side-title">Highest risk LGUs</h3>
      <ol className="toplist">
        {r.top_lgus.slice(0, 5).map((l) => (
          <li key={l.psgc10}>
            <button className="link" onClick={() => onLgu(l.psgc10)}>{l.name}</button>
            <span className="group-cell small"><i className="dot" style={{ background: GROUP_COLORS[l.action_group] }} />{l.action_group}</span>
          </li>
        ))}
      </ol>
      {r.province_governments.length > 0 && (
        <details className="more compact">
          <summary>Province governments ({r.province_governments.length}, separate fund)</summary>
          <ul className="toplist">
            {r.province_governments.map((l) => (
              <li key={l.psgc10}><button className="link" onClick={() => onLgu(l.psgc10)}>{l.name}</button><span className="muted small">{l.action_group}</span></li>
            ))}
          </ul>
        </details>
      )}
      <p className="hint">
        Context: Need gap {signed(s.need_gap)} · Poverty {s.poverty_incidence_pct == null ? '—' : `${num(s.poverty_incidence_pct, 1)}%`} (2023) · {s.learners_per_school == null ? '—' : int(s.learners_per_school)} learners/school (SY 2024–25) · DepEd GAA/learner {php(s.gaa_per_learner_php)} (FY 2024{s.nir_status === 'combined_vi_vii_nir' ? ', combined VI+VII+NIR' : s.nir_status === 'not_separately_appropriated' ? ', not separately appropriated' : ''}). Regional context only; not an LGU value.
      </p>
      <p className="source">Sources: BLGF SEF FY 2019–2025 · PSA FLEMMS 2024 · PSA Poverty 2023 · DepEd SY 2024–25 · BetterGov GAA FY 2024.</p>
      <p className="disclaimer">{disclaimer ?? MANDATORY_DISCLAIMER}</p>
    </div>
  )
}

// ================================================================= LGU table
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
  const [all, setAll] = useState(false)
  if (!rows) return <p className="muted">Loading…</p>
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const pager = (
    <div className="pager">
      <button className="btn ghost sm" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Previous page">Prev</button>
      <span>{total ? `${int(page * pageSize + 1)}–${int(Math.min(total, (page + 1) * pageSize))}` : '0'} of {int(total)}</span>
      <button className="btn ghost sm" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">Next</button>
    </div>
  )
  const toggle = <button className="btn ghost sm" onClick={() => setAll(!all)}>{all ? 'Fewer columns' : 'More columns'}</button>
  if (!all) {
    return (
      <>
        <div className="table-wrap">
          <table className="data results">
            <thead><tr><th scope="col">LGU</th><th scope="col">Action group</th><th scope="col">Why</th><th scope="col">Data coverage</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.psgc10} className={selected === r.psgc10 ? 'selected' : ''} onClick={() => onRow(r.psgc10)} tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && onRow(r.psgc10)}>
                  <td><span className="lgu-name">{r.name}</span><small className="sub">{r.province_name ?? r.region_name}</small></td>
                  <td><span className="group-cell"><i className="dot" style={{ background: GROUP_COLORS[r.action_group] }} />{r.action_group}</span></td>
                  <td className="reason">{GROUP_PLAIN[r.action_group]}</td>
                  <td>{r.coverage_label ?? '—'}</td>
                </tr>
              ))}
              {!rows.length && <tr><td colSpan={4} className="muted empty-cell">No LGUs match these filters.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="table-foot">{toggle}{pager}</div>
      </>
    )
  }
  const cols = LGU_COLUMNS
  return (
    <>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.key} className={c.num ? 'num' : ''} onClick={() => onSort(c.key)} title={c.help} scope="col" aria-sort={sort === c.key ? (desc ? 'descending' : 'ascending') : 'none'}>
                  {c.label}{sort === c.key ? (desc ? ' ↓' : ' ↑') : ''}
                </th>
              ))}
              <th>Tags</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.psgc10} className={selected === r.psgc10 ? 'selected' : ''} onClick={() => onRow(r.psgc10)} tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && onRow(r.psgc10)}>
                {cols.map((c) => (
                  <td key={c.key} className={c.num ? 'num' : ''}>
                    {c.key === 'action_group'
                      ? <span className="group-cell"><i className="dot" style={{ background: GROUP_COLORS[r.action_group] }} />{r.action_group}</span>
                      : c.key === 'name' ? <span className="lgu-name">{r.name}</span>
                      : c.key === 'risk' ? <span className="risk-cell">{r.risk != null && <i style={{ width: `${Math.max(0, Math.min(1, r.risk)) * 100}%` }} />}{num(r.risk, 2)}</span>
                      : c.fmt ? c.fmt(r) : String(r[c.key] ?? '—')}
                  </td>
                ))}
                <td>{(r.secondary_tags ?? []).map((t) => <span key={t} className="chip sm">{tagLabel(t)}</span>)}</td>
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={cols.length + 1} className="muted empty-cell">No LGUs match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-foot">
        {toggle}
        {pager}
      </div>
    </>
  )
}

// ================================================================= Phase 5: compare regions
const REGION_METRICS: { key: keyof RegionRow; label: string; fmt: (v: number) => string; tick?: string; higherIsConcern: boolean; period: string; source: string; note?: string }[] = [
  { key: 'median_risk', label: 'Median risk score', fmt: (v) => num(v, 2), higherIsConcern: true, period: 'FY 2019–2025', source: 'BLGF SEF · PSA 2023 · DepEd SY 2024–25' },
  { key: 'pct_chronic', label: 'Chronic low-spending LGUs (%)', fmt: (v) => pct(v), tick: '.0%', higherIsConcern: true, period: 'FY 2019–2025', source: 'BLGF SEF panel' },
  { key: 'pooled_ratio', label: 'Spending-to-collection ratio', fmt: (v) => pct(v), tick: '.0%', higherIsConcern: false, period: 'FY 2019–2025', source: 'BLGF SEF panel' },
  { key: 'untraceable_share_pooled', label: 'Untraceable spending share', fmt: (v) => pct(v), tick: '.0%', higherIsConcern: true, period: 'FY 2019–2025', source: 'BLGF SEF panel' },
  { key: 'gap_php_total', label: 'Collection–spending gap', fmt: (v) => php(v), higherIsConcern: true, period: 'FY 2019–2025', source: 'BLGF SEF panel' },
  { key: 'need_gap', label: 'Regional need gap (incl. literacy)', fmt: (v) => signed(v), higherIsConcern: true, period: 'poverty 2023 · SY 2024–25 · literacy 2024', source: 'PSA 2023 · DepEd SY 2024–25 · PSA FLEMMS 2024 · BLGF SEF' },
  { key: 'functional_literacy_pct', label: 'Functional literacy, ages 10–64', fmt: (v) => `${num(v, 1)}%`, higherIsConcern: false, period: '2024', source: 'PSA FLEMMS 2024' },
  { key: 'poverty_incidence_pct', label: 'Poverty incidence', fmt: (v) => `${num(v, 1)}%`, higherIsConcern: true, period: '2023', source: 'PSA 2023 Regional Poverty' },
  { key: 'learners_per_school', label: 'Public learners per school', fmt: (v) => num(v, 0), higherIsConcern: true, period: 'SY 2024–25', source: 'DepEd Enrolment SY 2024–25' },
  { key: 'gaa_per_learner_php', label: 'DepEd GAA per public learner', fmt: (v) => php(v), higherIsConcern: false, period: 'FY 2024', source: 'BetterGov Open Budget DepEd OSEC GAA FY 2024', note: 'Regions VI, VII and NIR share one combined value (the FY 2024 GAA has no NIR tag).' },
]

export function RegionsCompare({ rows, selected, onPick, disclaimer }: { rows: RegionRow[] | null; selected: string | null; onPick: (c: string | null) => void; disclaimer?: string }) {
  const [metric, setMetric] = useState<keyof RegionRow>('median_risk')
  const m = REGION_METRICS.find((x) => x.key === metric) ?? REGION_METRICS[0]
  const missingNames = useMemo(
    () => (rows ?? []).filter((r) => r[metric] == null).map((r) => r.region_short ?? r.region_name),
    [rows, metric],
  )
  const fig = useMemo(() => {
    if (!rows) return null
    const valid = rows.filter((r) => r[metric] != null)
    // Sort so highest-concern regions always sit at the top of the horizontal bar chart.
    const data = [...valid].sort((a, b) =>
      m.higherIsConcern ? (a[metric] as number) - (b[metric] as number) : (b[metric] as number) - (a[metric] as number),
    )
    const vals = data.map((r) => r[metric] as number)
    const lo = Math.min(...vals), hi = Math.max(...vals)
    const col = (v: number) => {
      const t = hi === lo ? 0.5 : (v - lo) / (hi - lo)
      const c = m.higherIsConcern ? t : 1 - t
      return SCALE.warm.reduce((acc, [p, color]) => (c >= p ? color : acc), SCALE.warm[0][1])
    }
    return {
      data: [{
        type: 'bar', orientation: 'h', y: data.map((r) => r.region_short ?? r.region_name), x: vals,
        customdata: data.map((r) => r.region_code),
        marker: { color: data.map((r) => (r.region_code === selected ? C.accent : col(r[metric] as number))) },
        text: vals.map((v) => m.fmt(v)), textposition: 'outside', textfont: { color: C.muted, size: 11 }, cliponaxis: false,
        hovertemplate: '%{y}: %{text}<extra></extra>',
      }],
      layout: { height: 470, margin: { l: 95, r: 65, t: 5, b: 25 }, xaxis: { tickformat: m.tick ?? '', showgrid: true }, bargap: 0.3 },
    }
  }, [rows, metric, m, selected])
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Compare regions</h2><p className="muted small">Cities &amp; municipalities only (18 regions). Sorted with highest concern at top; click a bar to toggle filter.</p></div>
        <select value={metric} onChange={(e) => setMetric(e.target.value as keyof RegionRow)} aria-label="Regional indicator">
          {REGION_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </select>
      </div>
      {fig ? <Plot ariaLabel={`Regions ranked by ${m.label}`} data={fig.data} layout={fig.layout} onClick={(p) => p.customdata && onPick(String(p.customdata))} /> : <p className="muted">Loading…</p>}
      {missingNames.length > 0 && <p className="hint">Not available: {missingNames.join(', ')}.</p>}
      <p className="source">Source: {m.source} · {m.period} · Regional level. {m.note ?? ''} Regional values never stand in for an LGU's own. {disclaimer ?? MANDATORY_DISCLAIMER}</p>
    </div>
  )
}

// ================================================================= Phase 5: follow-up queue
const RULE_LABELS: Record<string, string> = {
  high_need_chronic: 'Priority review',
  chronic_low_ratio: 'Chronic low spending',
  national_support_candidate: 'National support',
  high_traceability_share: 'Traceability request',
  robust_risk: 'Robust flag',
  crowding_alert: 'Crowded schools',
  unusual_year: 'Unusual year',
  data_verification: 'Verify data',
}
// Rules grouped by the decision a reviewer has to make.
const RULE_GROUPS: { label: string; rules: string[] }[] = [
  { label: 'Review first', rules: ['high_need_chronic', 'chronic_low_ratio', 'national_support_candidate', 'robust_risk'] },
  { label: 'Request or check records', rules: ['high_traceability_share', 'unusual_year', 'data_verification'] },
  { label: 'Context', rules: ['crowding_alert'] },
]
const RULE_REASON: Record<string, string> = {
  high_need_chronic: 'Repeated low spending in a high-need area',
  chronic_low_ratio: 'Repeated low spending relative to collections',
  national_support_candidate: 'High need, little SEF reaching each learner',
  high_traceability_share: 'Much spending not reported by school level',
  robust_risk: 'Stays high-risk under every sensitivity check',
  crowding_alert: 'Crowded schools compared with peers',
  unusual_year: 'One year differs sharply from peers',
  data_verification: 'Records need checking before drawing conclusions',
}
const RULE_PLAIN: Record<string, string> = {
  high_need_chronic: 'Who: low spending in K+ of 7 years and high need gap.',
  chronic_low_ratio: 'Who: spending-to-collection ratio below T in K+ of 7 years.',
  national_support_candidate: 'Who: high need gap without chronic low spending.',
  high_traceability_share: 'Who: untraceable share at or above the peer 90th percentile, or 100%.',
  robust_risk: 'Who: top 10% risk across the default and all sensitivity settings.',
  crowding_alert: 'Who: top quarter for learners per school among peers.',
  unusual_year: 'Who: single-year ratio outside peers (|modified z| > 3.5).',
  data_verification: 'Who: incomplete window, ₱0-spending year, or CV > 20% poverty estimate.',
}

type QueueProps = {
  counts: Record<string, number> | null
  prompts: ActionPrompt[] | null
  total: number
  rule: string
  onRule: (r: string) => void
  onLgu: (p: string) => void
  scope: string
  page: number
  pageSize: number
  onPage: (page: number) => void
  loading: boolean
  error: string | null
  disclaimer?: string
}
export function ActionQueue({ counts, prompts, total, rule, onRule, onLgu, scope, disclaimer, page, pageSize, onPage, loading, error }: QueueProps) {
  const visible = prompts ?? []
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const followUpText = prompts?.find((p) => p.follow_up)?.follow_up
  return (
    <div className="card queue-card">
      <div className="card-head">
        <div><h2>Follow-up queue</h2><p className="muted small">What to request or check next, by rule — {scope}. An LGU can appear under multiple rules.</p></div>
      </div>
      <div className="rule-groups" aria-label="Follow-up rules">
        {RULE_GROUPS.map((g) => ({ ...g, rules: g.rules.filter((r) => counts?.[r]) })).filter((g) => g.rules.length).map((g) => (
          <div key={g.label} role="group" aria-label={g.label}>
            <h3>{g.label}</h3>
            <div className="rule-chips">
              {g.rules.map((r) => (
                <button key={r} className={`chip-btn ${rule === r ? 'on' : ''}`} onClick={() => onRule(r)} aria-pressed={rule === r}>
                  {RULE_LABELS[r]} <b>{int(counts?.[r] ?? 0)}</b>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {followUpText && (
        <p className="queue-action">
          <b>Recommended follow-up:</b> {followUpText}
          <small>{RULE_PLAIN[rule] ?? ''}</small>
        </p>
      )}
      <div className={`queue ${pages > 1 ? 'paged' : ''}`} aria-busy={loading}>
        {error ? <p className="warn">{error}</p> : !prompts ? <p className="muted">Loading…</p> : visible.map((p) => {
          const note = p.suppression_reason?.replace(/_/g, ' ').replace(/;/g, '; ')
          const reason = RULE_REASON[p.rule] ?? p.condition_text
          const detailText = `${reason}${note ? ` · note: ${note}` : ''}`
          return (
          <button key={`${p.psgc10}-${p.rule}`} className="queue-row" disabled={loading || !!error} onClick={() => onLgu(p.psgc10)}>
            <span className="dot" style={{ background: GROUP_COLORS[p.action_group] }} />
            <span className="q-name"><b>{p.name}</b><small>{p.province_name ?? p.region_name} · {p.action_group}</small></span>
            <span className="q-cond" title={`${detailText} · rule: ${p.condition_text}`}>{detailText}</span>
          </button>
          )
        })}
        {prompts && prompts.length === 0 && <p className="muted">No prompts for this rule in the current scope.</p>}
      </div>
      <nav className="table-foot queue-pagination" aria-label="Follow-up queue pages">
        <span className="hint" aria-live="polite">{loading ? 'Loading page…' : error ? 'Unable to load page' : total ? `Showing ${int(page * pageSize + 1)}–${int(page * pageSize + visible.length)} of ${int(total)}` : '0 results'}</span>
        <div className="pager">
          <button className="btn ghost sm" disabled={loading || page === 0} onClick={() => onPage(page - 1)}>Previous</button>
          <label>Page <select aria-label="Follow-up page" value={page} disabled={loading || !!error || !total} onChange={(e) => onPage(Number(e.target.value))}>
            {Array.from({ length: pages }, (_, i) => <option value={i} key={i}>{i + 1}</option>)}
          </select> of {int(pages)}</label>
          <button className="btn ghost sm" disabled={loading || !!error || page >= pages - 1} onClick={() => onPage(page + 1)}>Next</button>
        </div>
      </nav>
      <p className="disclaimer">{disclaimer ?? MANDATORY_DISCLAIMER}</p>
    </div>
  )
}

// ================================================================= method note
export function MethodNote({ meta, open }: { meta: Meta; open?: boolean }) {
  return (
    <details className="card method" open={open}>
      <summary>How EDU-MONEYTOR works — method and sources</summary>
      <div className="method-grid">
        <div>
          <h4>The three gaps</h4>
          <p><b>Spending:</b> spending-to-collection ratio each year (FY 2019–2025). A "low year" is below threshold T; "chronic" = low in K+ of 7 years (requires ≥ 5 valid years).</p>
          <p><b>Traceability:</b> share of spending reported as General Administration or "Others" instead of by school level.</p>
          <p><b>Need:</b> need (75% poverty, 25% learners per school) minus SEF spending per learner, ranked within peer groups.</p>
        </div>
        <div>
          <h4>Scoring</h4>
          <p>Each gap is a percentile among similar LGUs (same type and income class). Risk = weighted average of available components (default 30/30/30/10); missing components are never imputed.</p>
          <p>Action groups are checked in order: {meta.action_groups.map((g) => g.group).join(' · ')}.</p>
        </div>
        <div>
          <h4>Sources</h4>
          <p>BLGF SEF panel FY 2009–2025 (cross-checked with BLGF SRE) · PSA PSGC 3Q 2026 · PSA 2023 municipal SAE &amp; HUC poverty · DepEd enrolment SY 2024–25 · PSA FLEMMS 2024 · BetterGov DepEd GAA FY 2024 · boundaries: faeldon/philippines-json-maps (MIT).</p>
        </div>
      </div>
      <p className="disclaimer">{meta.disclaimer}</p>
    </details>
  )
}
