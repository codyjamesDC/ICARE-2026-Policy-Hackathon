import { useMemo, useState } from 'react'
import Plot from '../Plot'
import type { ActionPrompt, LguRow, Meta, RegionProfile as RegionProfileT, RegionRow, Setting } from '../api'
import { LGU_COLUMNS } from '../columns'
import { GROUP_COLORS, GROUP_PLAIN, int, num, pct, php, signed, tagLabel } from '../format'
import { C, SCALE } from '../theme'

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
        <div><p className="eyebrow">Settings</p><h2>Adjust the method</h2></div>
        <button className="icon-btn" onClick={onClose} aria-label="Close settings">✕</button>
      </div>
      <p className="muted small">Every change is recomputed on the server; the map, groups, list and profiles update together.</p>

      <h4>How much each gap counts</h4>
      {slider('w_s', 'Spending', 'spends little of what it collects', 0, 1, 0.05, share)}
      {slider('w_t', 'Traceability', 'spending not reported by school level', 0, 1, 0.05, share)}
      {slider('w_n', 'Need', 'high need, little SEF per learner', 0, 1, 0.05, share)}
      {slider('w_v', 'Year-to-year swings', 'its spending rate jumps up and down', 0, 1, 0.05, share)}
      {total === 0 && <p className="warn">At least one weight must be above zero.</p>}

      <h4>Rules</h4>
      {slider('t', 'Low-year threshold', 'a year counts as "low" if spending is below this share of collections', 0.4, 0.9, 0.05, (v) => pct(v))}
      {slider('k', 'Low years for "chronic"', 'how many low years (out of 7) make a pattern', 2, 7, 1, (v) => `${v} of 7`)}
      {slider('poverty_weight', 'Need: poverty vs crowding', 'how the need score mixes poverty and learners per school', 0, 1, 0.05, (v) => `${pct(v)} / ${pct(1 - v)}`)}
      <button className="btn ghost" onClick={() => onChange(defaults)}>Reset to defaults</button>

      <h4>Is the ranking stable?</h4>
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
          <p className="muted small">Rank agreement (Spearman ρ) between the current ranking and each alternative. <b>{sensitivity.robust_count}</b> LGUs stay in the top 10% under every setting — the most defensible names to act on.</p>
        </>
      ) : <p className="muted">Loading…</p>}
    </aside>
  )
}

// ================================================================= overview (side card)
type Group = { group: string; action: string; count: number; gap_php: number }

export function Overview({ groups, robust, active, onPick, title }: { groups: Group[] | null; robust: number | null; active: string | null; onPick: (g: string | null) => void; title: string }) {
  if (!groups) return <div className="card side-card"><p className="muted">Loading…</p></div>
  const flagged = groups.filter((g) => !['No major flag', 'Insufficient data'].includes(g.group))
  const nFlag = flagged.reduce((a, g) => a + g.count, 0)
  const gap = flagged.reduce((a, g) => a + g.gap_php, 0)
  return (
    <div className="card side-card">
      <p className="eyebrow">{title}</p>
      <div className="stats">
        <div><b>{int(nFlag)}</b><span>LGUs flagged for follow-up</span></div>
        <div><b>{php(gap)}</b><span>collection–spending gap they hold</span></div>
        <div><b>{robust == null ? '—' : int(robust)}</b><span>robust flags (top 10% under every setting)</span></div>
      </div>
      <h3 className="side-title">Action groups</h3>
      <ul className="groups">
        {groups.map((g) => (
          <li key={g.group}>
            <button className={`group-row ${active === g.group ? 'on' : ''}`} onClick={() => onPick(active === g.group ? null : g.group)} aria-pressed={active === g.group}>
              <span className="dot" style={{ background: GROUP_COLORS[g.group] }} />
              <span className="g-text"><b>{g.group}</b><small>{GROUP_PLAIN[g.group]}</small></span>
              <span className="g-count">{int(g.count)}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="hint">Click a group to highlight it on the map and filter the list.</p>
    </div>
  )
}

// ================================================================= region side card
export function RegionPanel({ r, onLgu, onClear }: { r: RegionProfileT; onLgu: (p: string) => void; onClear: () => void }) {
  const s = r.summary
  const flagged = ['Priority review', 'Technical assistance', 'National support candidate', 'Reporting fix']
  return (
    <div className="card side-card">
      <div className="side-head">
        <div><p className="eyebrow">Region</p><h2>{s.region_short ?? s.region_name}</h2></div>
        <button className="btn ghost sm" onClick={onClear}>← All regions</button>
      </div>
      <div className="stats">
        <div><b>{pct(s.pooled_ratio)}</b><span>of SEF collected was spent</span></div>
        <div><b>{pct(s.untraceable_share_pooled)}</b><span>of spending untraceable</span></div>
        <div><b>{s.functional_literacy_pct == null ? '—' : `${num(s.functional_literacy_pct, 0)}%`}</b><span>functional literacy (2024)</span></div>
      </div>
      <div className="mini-groups">
        {flagged.map((g) => (
          <span key={g}><i className="dot" style={{ background: GROUP_COLORS[g] }} />{g} <b>{r.action_group_counts[g] ?? 0}</b></span>
        ))}
      </div>
      <h3 className="side-title">Highest risk here</h3>
      <ol className="toplist">
        {r.top_lgus.slice(0, 6).map((l) => (
          <li key={l.psgc10}>
            <button className="link" onClick={() => onLgu(l.psgc10)}>{l.name}</button>
            <span className="group-cell small"><i className="dot" style={{ background: GROUP_COLORS[l.action_group] }} />{l.action_group}</span>
          </li>
        ))}
      </ol>
      {r.province_governments.length > 0 && (
        <details className="more compact">
          <summary>Province governments ({r.province_governments.length})</summary>
          <ul className="toplist">
            {r.province_governments.map((l) => (
              <li key={l.psgc10}><button className="link" onClick={() => onLgu(l.psgc10)}>{l.name}</button><span className="muted small"> {l.action_group}</span></li>
            ))}
          </ul>
        </details>
      )}
      <p className="hint">Regional need gap {signed(s.need_gap)} · poverty {s.poverty_incidence_pct == null ? '—' : `${num(s.poverty_incidence_pct, 0)}%`} (2023). Regional values are context, not any LGU's own.</p>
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
  const cols = all ? LGU_COLUMNS : LGU_COLUMNS.filter((c) => c.core)
  const pages = Math.max(1, Math.ceil(total / pageSize))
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
              {all && <th>Tags</th>}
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
                      : c.key === 'risk' ? <span className="risk-cell"><i style={{ width: `${(r.risk ?? 0) * 100}%` }} />{num(r.risk, 2)}</span>
                      : c.fmt ? c.fmt(r) : String(r[c.key] ?? '—')}
                  </td>
                ))}
                {all && <td>{(r.secondary_tags ?? []).map((t) => <span key={t} className="chip sm">{tagLabel(t)}</span>)}</td>}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={cols.length} className="muted">No LGUs match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-foot">
        <button className="btn ghost sm" onClick={() => setAll(!all)}>{all ? 'Fewer columns' : 'More columns'}</button>
        <div className="pager">
          <button className="btn ghost sm" disabled={page === 0} onClick={() => onPage(page - 1)} aria-label="Previous page">‹</button>
          <span>{total ? `${int(page * pageSize + 1)}–${int(Math.min(total, (page + 1) * pageSize))}` : '0'} of {int(total)}</span>
          <button className="btn ghost sm" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)} aria-label="Next page">›</button>
        </div>
      </div>
    </>
  )
}

// ================================================================= Phase 5: compare regions
const REGION_METRICS: { key: keyof RegionRow; label: string; fmt: (v: number) => string; tick?: string; higherIsConcern: boolean; period: string; note?: string }[] = [
  { key: 'median_risk', label: 'Median risk score', fmt: (v) => num(v, 2), higherIsConcern: true, period: 'scored years' },
  { key: 'pct_chronic', label: 'LGUs with chronic low spending', fmt: (v) => pct(v), tick: '.0%', higherIsConcern: true, period: 'scored years' },
  { key: 'pooled_ratio', label: 'Share of SEF collections spent', fmt: (v) => pct(v), tick: '.0%', higherIsConcern: false, period: 'scored years' },
  { key: 'untraceable_share_pooled', label: 'Share of spending untraceable', fmt: (v) => pct(v), tick: '.0%', higherIsConcern: true, period: 'scored years' },
  { key: 'gap_php_total', label: 'Collection–spending gap', fmt: (v) => php(v), higherIsConcern: true, period: 'scored years' },
  { key: 'need_gap', label: 'Regional need gap (incl. literacy)', fmt: (v) => signed(v), higherIsConcern: true, period: 'poverty 2023 · SY 2024–25 · literacy 2024' },
  { key: 'functional_literacy_pct', label: 'Functional literacy, ages 10–64', fmt: (v) => `${num(v, 1)}%`, higherIsConcern: false, period: 'PSA FLEMMS 2024' },
  { key: 'poverty_incidence_pct', label: 'Poverty incidence', fmt: (v) => `${num(v, 0)}%`, higherIsConcern: true, period: 'PSA 2023' },
  { key: 'learners_per_school', label: 'Public learners per school', fmt: (v) => num(v, 0), higherIsConcern: true, period: 'DepEd SY 2024–25' },
  { key: 'gaa_per_learner_php', label: 'DepEd GAA per public learner', fmt: (v) => php(v), higherIsConcern: false, period: 'FY 2024', note: 'Regions VI, VII and NIR share one combined value (the FY 2024 GAA has no NIR tag).' },
]

export function RegionsCompare({ rows, selected, onPick }: { rows: RegionRow[] | null; selected: string | null; onPick: (c: string | null) => void }) {
  const [metric, setMetric] = useState<keyof RegionRow>('median_risk')
  const m = REGION_METRICS.find((x) => x.key === metric) ?? REGION_METRICS[0]
  const fig = useMemo(() => {
    if (!rows) return null
    const data = rows.filter((r) => r[metric] != null).sort((a, b) => (a[metric] as number) - (b[metric] as number))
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
        marker: { color: data.map((r) => (r.region_code === selected ? '#ffffff' : col(r[metric] as number))) },
        text: vals.map((v) => m.fmt(v)), textposition: 'outside', textfont: { color: C.muted, size: 11 }, cliponaxis: false,
        hovertemplate: '%{y}: %{text}<extra></extra>',
      }],
      layout: { height: 470, margin: { l: 95, r: 60, t: 5, b: 25 }, xaxis: { tickformat: m.tick ?? '', showgrid: true }, bargap: 0.3 },
    }
  }, [rows, metric, m, selected])
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Compare regions</h2><p className="muted small">Cities and municipalities only. Click a bar to open the region.</p></div>
        <select value={metric} onChange={(e) => setMetric(e.target.value as keyof RegionRow)} aria-label="Regional indicator">
          {REGION_METRICS.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}
        </select>
      </div>
      {fig ? <Plot ariaLabel={`Regions ranked by ${m.label}`} data={fig.data} layout={fig.layout} onClick={(p) => p.customdata && onPick(String(p.customdata))} /> : <p className="muted">Loading…</p>}
      <p className="source">{m.label} · {m.period}. Brighter = more concern. {m.note ?? ''} Regional values never stand in for an LGU's own.</p>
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
const RULE_ORDER = Object.keys(RULE_LABELS)
const RULE_PLAIN: Record<string, string> = {
  high_need_chronic: 'Who: low spending in 4+ of 7 years and a high need gap.',
  chronic_low_ratio: 'Who: spending below the threshold in 4+ of 7 years.',
  national_support_candidate: 'Who: high need gap but not a chronic low spender.',
  high_traceability_share: 'Who: untraceable share in the top 10% of peers, or 100%.',
  robust_risk: 'Who: top 10% risk under every weight setting.',
  crowding_alert: 'Who: top quarter for learners per school among peers.',
  unusual_year: 'Who: a year far outside what similar LGUs reported.',
  data_verification: 'Who: too few complete years, a ₱0-spending year, or unreliable poverty data.',
}

type QueueProps = {
  counts: Record<string, number> | null
  prompts: ActionPrompt[] | null
  total: number
  rule: string
  onRule: (r: string) => void
  onLgu: (p: string) => void
  scope: string
}
export function ActionQueue({ counts, prompts, total, rule, onRule, onLgu, scope }: QueueProps) {
  return (
    <div className="card">
      <div className="card-head">
        <div><h2>Follow-up queue</h2><p className="muted small">What to request or check next, by rule — {scope}. Start with Priority review. An LGU can appear under more than one rule (all Priority review LGUs are also chronic low spenders).</p></div>
      </div>
      <div className="rule-chips" aria-label="Follow-up rules">
        {RULE_ORDER.filter((r) => counts?.[r]).map((r) => (
          <button key={r} className={`chip-btn ${rule === r ? 'on' : ''}`} onClick={() => onRule(r)} aria-pressed={rule === r}>
            {RULE_LABELS[r]} <b>{int(counts?.[r] ?? 0)}</b>
          </button>
        ))}
      </div>
      {prompts && prompts.length > 0 && <p className="queue-action">→ {prompts[0].follow_up}<small>{RULE_PLAIN[rule] ?? ''}</small></p>}
      <div className="queue">
        {!prompts ? <p className="muted">Loading…</p> : prompts.slice(0, 60).map((p) => (
          <button key={`${p.psgc10}-${p.rule}`} className="queue-row" onClick={() => onLgu(p.psgc10)}
            title={`Rule: ${p.condition_text}${p.suppression_reason ? `\nNotes: ${p.suppression_reason}` : ''}`}>
            <span className="dot" style={{ background: GROUP_COLORS[p.action_group] }} />
            <span className="q-name"><b>{p.name}</b><small>{p.province_name ?? p.region_name}</small></span>
            <span className="q-cond">{p.action_group}{p.suppression_reason?.includes('zero_spending') ? ' · has a ₱0-spending year to verify' : ''}</span>
          </button>
        ))}
        {prompts && prompts.length === 0 && <p className="muted">No prompts for this rule here.</p>}
      </div>
      {prompts && total > 60 && <p className="hint">Showing 60 of {int(total)}.</p>}
    </div>
  )
}

// ================================================================= method note
export function MethodNote({ meta, open }: { meta: Meta; open?: boolean }) {
  return (
    <details className="card method" open={open}>
      <summary>How EDU-Moneytor works — method, sources and wording</summary>
      <div className="method-grid">
        <div>
          <h4>The three gaps</h4>
          <p><b>Spending:</b> share of SEF collections spent each year (FY 2019–2025). A "low year" is below the threshold; "chronic" = low in K of 7 years.</p>
          <p><b>Traceability:</b> share of spending reported as General Administration or "Others" instead of by school level.</p>
          <p><b>Need:</b> need (75% poverty, 25% learners per school) minus SEF spent per learner, ranked among similar LGUs.</p>
        </div>
        <div>
          <h4>Scoring</h4>
          <p>Each gap is a percentile among similar LGUs (same type and income class). Risk = weighted mix: by default the three gaps count equally (30% each) and year-to-year volatility adds 10%. Missing parts are never filled in; LGUs need 5 of 7 valid years.</p>
          <p>Action groups are checked in order: {meta.action_groups.map((g) => g.group).join(' → ')}.</p>
        </div>
        <div>
          <h4>Sources</h4>
          <p>BLGF SEF panel FY 2009–2025 (cross-checked with BLGF SRE) · PSA PSGC 3Q 2026 · PSA 2023 city/municipal poverty estimates · DepEd enrolment SY 2024–25 · PSA FLEMMS 2024 · BetterGov DepEd GAA FY 2024 · boundaries: faeldon/philippines-json-maps (MIT).</p>
          <p><b>Wording:</b> "spending-to-collection ratio", not utilization; "collection–spending gap", not idle funds; "flagged for review", never corruption.</p>
        </div>
      </div>
      <p className="disclaimer">{meta.disclaimer}</p>
    </details>
  )
}
