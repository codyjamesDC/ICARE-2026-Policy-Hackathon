import { useMemo, useState, type ReactNode } from 'react'
import Plot from '../Plot'
import type { PlaceProfile as Profile } from '../api'
import { GROUP_COLORS, GROUP_PLAIN, TYPE_LABELS, int, num, pct, php, signed, tagLabel } from '../format'
import { C } from '../theme'
import { PRESETS, type Preset } from '../experience'

const CATEGORY_LABELS: Record<string, string> = {
  general_admin_php: 'General Administration',
  others_php: 'Others',
  elementary_php: 'Elementary',
  secondary_php: 'Secondary',
  education_subsidiary_services_php: 'Subsidiary services',
  vocational_technical_php: 'Vocational/technical',
  university_college_php: 'University/college',
  adult_education_php: 'Adult education',
  sports_maintenance_php: 'Sports facilities',
  manpower_dev_tool_php: 'Manpower development',
  loan_amortization_php: 'Loan principal',
  interest_payment_php: 'Loan interest',
}
const CATEGORY_COLORS: Record<string, string> = {
  general_admin_php: '#818cf8',
  others_php: '#6366f1',
  elementary_php: '#10b981',
  secondary_php: '#34d399',
  education_subsidiary_services_php: '#38bdf8',
  vocational_technical_php: '#f59e0b',
  university_college_php: '#fb923c',
  adult_education_php: '#a78bfa',
  sports_maintenance_php: '#2dd4bf',
  manpower_dev_tool_php: '#e879f9',
  loan_amortization_php: '#94a3b8',
  interest_payment_php: '#64748b',
}
const FALLBACK_COLORS = ['#7dd3fc', '#fcd34d', '#cbd5e1', '#fca5a5']

const COMPONENTS = [
  { key: 'S', label: 'Low spending', hint: 'lower spending-to-collection ratio' },
  { key: 'T', label: "Can't be traced", hint: 'share under General Administration + Others' },
  { key: 'N', label: 'Need vs funding', hint: 'high need, low SEF per learner' },
  { key: 'V', label: 'Year-to-year swings', hint: 'year-to-year ratio volatility' },
] as const

type Props = { profile: Profile; disclaimer?: string; onClose: () => void; preset: Preset }

// Charts mount only once a section is open, so they size to a visible container.
function Evidence({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="more evidence" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{title}</summary>
      {open && children}
    </details>
  )
}

const fmtMaybePct = (v: unknown, digits = 1) => (typeof v === 'number' && !Number.isNaN(v) ? `${num(v, digits)}%` : '—')
const fmtMaybeInt = (v: unknown) => (typeof v === 'number' && !Number.isNaN(v) ? num(v, 0) : '—')

// 'municipality__1st' -> '1st-class municipalities'
function peerLabel(g: string | null | undefined): string {
  if (!g) return 'similar LGUs'
  const [type, cls] = g.split('__')
  const plural: Record<string, string> = {
    municipality: 'municipalities', component_city: 'component cities', highly_urbanized_city: 'highly urbanized cities',
    independent_component_city: 'independent component cities', province_government: 'provinces',
  }
  const t = plural[type] ?? type.replace(/_/g, ' ')
  return cls ? `${cls.replace(/_/g, '–')}-class ${t}` : t
}

function YearlyIndicators({ profile: p }: { profile: Profile }) {
  const [start, end] = p.context.setting.window
  const years = Array.from({ length: 7 }, (_, index) => {
    const fiscalYear = 2019 + index
    return { fiscalYear, data: p.series.find((year) => year.fiscal_year === fiscalYear) }
  })
  return (
    <section className="block year-tracker" aria-label="Yearly SEF indicators">
      <p className="muted small">Reported amounts and flags by fiscal year. The active scoring window is FY {start}–{end}; a year outside it is shown for context only.</p>
      <div className="table-wrap">
        <table className="data">
          <thead><tr><th scope="col">FY</th><th scope="col" className="num">Collected</th><th scope="col" className="num">Spent</th><th scope="col" className="num">Spending ratio</th><th scope="col" className="num">Traceability share</th><th scope="col">Year status</th></tr></thead>
          <tbody>
            {years.map(({ fiscalYear, data: year }) => {
              const flags = [
                year?.is_zero_spending_verification ? 'Verify reported ₱0 spending' : null,
                year?.is_valid_year && year.low_year ? `Below ${pct(p.context.setting.T)}` : null,
                year?.is_unusual_year ? 'Unusual vs peers' : null,
                !year ? 'No source row' : !year.is_valid_year ? (year.reporting_status?.replace(/_/g, ' ') || 'Not valid for scoring') : null,
                fiscalYear < start || fiscalYear > end ? 'Outside scoring window' : null,
              ].filter(Boolean)
              return <tr key={fiscalYear}>
                <th scope="row">{fiscalYear}</th>
                <td className="num">{php(year?.collections_php)}</td>
                <td className="num">{php(year?.total_spending_php)}</td>
                <td className="num">{pct(year?.ratio)}</td>
                <td className="num">{pct(year?.untraceable_share)}</td>
                <td>{flags.length ? flags.join(' · ') : 'Valid year'}</td>
              </tr>
            })}
          </tbody>
        </table>
      </div>
      <p className="source">Source: BLGF SEF panel, nominal PHP. Traceability share = General Administration + Others divided by reported spending. Missing values are shown as unavailable. A low ratio or unusual year is a prompt to check records, not a finding of wrongdoing.</p>
    </section>
  )
}

export default function PlaceProfile({ profile: p, disclaimer, onClose, preset }: Props) {
  const h = p.header
  const T = p.context.setting.T
  const [w0, w1] = p.context.setting.window
  const wm = p.window_metrics
  const n = p.need
  const tags = h.secondary_tags ?? []
  const isProv = h.lgu_type === 'province_government'
  const disclaimerText = disclaimer ?? p.context.disclaimer ?? 'Associations and flags do not establish inefficiency or wrongdoing.'

  const series = useMemo(() => {
    const yrs = p.series.map((s) => s.fiscal_year)
    const low = p.series.filter((s) => s.low_year && s.fiscal_year >= w0 && s.fiscal_year <= w1)
    const verify = p.series.filter((s) => s.is_zero_spending_verification)
    const unusual = p.series.filter((s) => s.is_unusual_year)
    const fillX: (number | null)[] = []
    const fillMin: (number | null)[] = []
    const fillColl: (number | null)[] = []
    const fillSpent: (number | null)[] = []
    for (let i = 0; i < p.series.length; i++) {
      const cur = p.series[i]
      const c = cur.collections_php
      const s = cur.total_spending_php
      if (i > 0) {
        const prev = p.series[i - 1]
        const pc = prev.collections_php
        const ps = prev.total_spending_php
        if (pc != null && ps != null && c != null && s != null) {
          const d0 = pc - ps
          const d1 = c - s
          if (d0 * d1 < 0) {
            const frac = d0 / (d0 - d1)
            const xCross = prev.fiscal_year + frac * (cur.fiscal_year - prev.fiscal_year)
            const yCross = pc + frac * (c - pc)
            fillX.push(xCross)
            fillMin.push(yCross)
            fillColl.push(yCross)
            fillSpent.push(yCross)
          }
        }
      }
      const m = c != null && s != null ? Math.min(c, s) : null
      fillX.push(cur.fiscal_year)
      fillMin.push(m)
      fillColl.push(m != null ? c : null)
      fillSpent.push(m != null ? s : null)
    }
    return {
      data: [
        { x: fillX, y: fillMin, type: 'scatter', mode: 'lines', line: { width: 0 }, hoverinfo: 'skip', showlegend: false, connectgaps: false },
        { x: fillX, y: fillColl, type: 'scatter', mode: 'lines', line: { width: 0 }, fill: 'tonexty', fillcolor: 'rgba(224,83,71,0.16)', name: 'Collected > Spent', hoverinfo: 'skip', showlegend: false, connectgaps: false },
        { x: fillX, y: fillMin, type: 'scatter', mode: 'lines', line: { width: 0 }, hoverinfo: 'skip', showlegend: false, connectgaps: false },
        { x: fillX, y: fillSpent, type: 'scatter', mode: 'lines', line: { width: 0 }, fill: 'tonexty', fillcolor: 'rgba(74,136,229,0.10)', name: 'Spent > Collected', hoverinfo: 'skip', showlegend: false, connectgaps: false },
        { x: yrs, y: p.series.map((s) => s.collections_php), name: 'Collected', type: 'scatter', mode: 'lines+markers', line: { color: '#4ea8de', width: 2.2 }, marker: { size: 4, color: '#4ea8de' } },
        { x: yrs, y: p.series.map((s) => s.total_spending_php), name: 'Spent', type: 'scatter', mode: 'lines+markers', line: { color: '#f2a541', width: 2.2 }, marker: { size: 4, color: '#f2a541' } },
        { x: yrs, y: p.series.map((s) => (s.collections_php != null ? s.collections_php * T : null)), name: `${pct(T)} of collected`, type: 'scatter', mode: 'lines',
          line: { color: '#5b6880', dash: 'dot', width: 1.2 } },
        { x: low.map((s) => s.fiscal_year), y: low.map((s) => s.total_spending_php), name: `Below ${pct(T)} (low year)`, type: 'scatter', mode: 'markers',
          marker: { size: 9, color: '#e05347', line: { color: C.bg, width: 1.5 } } },
        ...(verify.length ? [{ x: verify.map((s) => s.fiscal_year), y: verify.map(() => 0), name: '₱0 spent reported (verify)', type: 'scatter', mode: 'markers',
          marker: { symbol: 'triangle-up', size: 9, color: '#8d9ab0' } }] : []),
        ...(unusual.length ? [{ x: unusual.map((s) => s.fiscal_year), y: unusual.map((s) => s.total_spending_php), name: 'Unusual year vs peers', type: 'scatter', mode: 'markers',
          marker: { symbol: 'diamond-open', size: 13, color: '#c4b5fd', line: { width: 2 } } }] : []),
      ],
      layout: {
        height: 295, margin: { l: 54, r: 12, t: 24, b: 48 },
        yaxis: { tickformat: '~s', tickprefix: '₱', rangemode: 'tozero' }, xaxis: { dtick: 2 },
        legend: { orientation: 'h', y: -0.22 },
        hovermode: 'x unified',
        shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: w0 - 0.5, x1: w1 + 0.5, y0: 0, y1: 1, fillcolor: 'rgba(56,168,157,0.06)', line: { width: 0 } }],
        annotations: [{ xref: 'x', yref: 'paper', x: (w0 + w1) / 2, y: 1.02, yanchor: 'bottom', text: `scored years FY ${w0}–${w1}`, showarrow: false, font: { size: 10, color: C.muted } }],
      },
    }
  }, [p.series, T, w0, w1])

  const comps = useMemo(() => {
    const maxContrib = Math.max(0, ...COMPONENTS.map((c) => p.components[c.key].contribution ?? 0))
    const xMax = Math.max(0.6, maxContrib * 1.35)
    return {
      data: [{
        type: 'bar', orientation: 'h',
        y: COMPONENTS.map((c) => c.label).reverse(),
        x: COMPONENTS.map((c) => p.components[c.key].contribution ?? 0).reverse(),
        customdata: COMPONENTS.map((c) => [c.hint, p.components[c.key].percentile, p.components[c.key].weight]).reverse(),
        hovertemplate: '<b>%{y}</b>: %{customdata[0]}<br>worse than %{customdata[1]:.0%} of peer LGUs · weight %{customdata[2]:.0%}<extra></extra>',
        marker: { color: ['#687584', '#5b8def', '#38a89d', '#e05347'] },
        text: COMPONENTS.map((c) => (p.components[c.key].percentile == null ? 'no data' : `worse than ${pct(p.components[c.key].percentile)}`)).reverse(),
        textposition: 'outside', textfont: { color: C.muted, size: 11 }, cliponaxis: false,
      }],
      layout: { height: 190, margin: { l: 132, r: 96, t: 8, b: 42 }, xaxis: { range: [0, xMax], title: { text: 'points added to risk score' } }, bargap: 0.35 },
    }
  }, [p.components])

  const compo = useMemo(() => {
    const refMap = p.composition.reference ?? {}
    const poolMap = p.composition.pooled_window ?? {}
    const keys = Array.from(new Set([...Object.keys(refMap), ...Object.keys(poolMap)])).filter(
      (k) => (refMap[k] ?? 0) > 0 || (poolMap[k] ?? 0) > 0,
    )
    const refTotal = keys.reduce((a, k) => a + (refMap[k] ?? 0), 0)
    const poolTotal = keys.reduce((a, k) => a + (poolMap[k] ?? 0), 0)
    if (refTotal <= 0 && poolTotal <= 0) return null
    const refLabel = `FY ${p.composition.reference_year}`
    const poolLabel = `FY ${w0}–${w1}`
    return {
      schoolTotal: (poolMap.elementary_php ?? 0) + (poolMap.secondary_php ?? 0),
      data: keys.map((k, idx) => {
        const rv = refMap[k] ?? 0
        const pv = poolMap[k] ?? 0
        const label = CATEGORY_LABELS[k] ?? k
        return {
          type: 'bar',
          orientation: 'h',
          name: label,
          y: [refLabel, poolLabel],
          x: [refTotal > 0 ? rv / refTotal : 0, poolTotal > 0 ? pv / poolTotal : 0],
          customdata: [php(rv), php(pv)],
          hovertemplate: `${label} (%{y}): %{x:.1%} (%{customdata})<extra></extra>`,
          marker: { color: CATEGORY_COLORS[k] ?? FALLBACK_COLORS[idx % FALLBACK_COLORS.length] },
        }
      }),
      layout: {
        barmode: 'stack',
        height: 150,
        margin: { l: 86, r: 12, t: 8, b: 48 },
        xaxis: { tickformat: '.0%', range: [0, 1] },
        yaxis: { autorange: 'reversed' },
        legend: { orientation: 'h', y: -0.38 },
        showlegend: true,
      },
    }
  }, [p.composition, w0, w1])

  const peer = useMemo(() => {
    const dots = p.peer.dots.filter((d) => d.pooled_ratio != null && d.untraceable_share_pooled != null)
    const me = dots.find((d) => d.psgc10 === h.psgc10)
    const medRatio = p.peer.median_pooled_ratio
    const medUntr = p.peer.median_untraceable_share
    const shapes: Record<string, unknown>[] = [
      { type: 'line', xref: 'x', yref: 'paper', x0: T, x1: T, y0: 0, y1: 1, line: { color: '#e05347', dash: 'dot', width: 1.3 } },
    ]
    const annotations: Record<string, unknown>[] = [
      { xref: 'x', yref: 'paper', x: T, y: 1.02, yanchor: 'bottom', xanchor: 'center', text: `T = ${pct(T)}`, showarrow: false, font: { size: 10, color: '#e05347' } },
    ]
    if (medRatio != null) {
      const mx = Math.min(medRatio, 1.5)
      shapes.push({ type: 'line', xref: 'x', yref: 'paper', x0: mx, x1: mx, y0: 0, y1: 1, line: { color: '#94a3b8', dash: 'dash', width: 1.2 } })
      annotations.push({ xref: 'x', yref: 'paper', x: mx, y: 0.03, yanchor: 'bottom', xanchor: mx > 1.2 ? 'right' : 'left', xshift: mx > 1.2 ? -4 : 4, text: `Peer median ${pct(medRatio)}`, showarrow: false, font: { size: 10, color: '#94a3b8' } })
    }
    if (medUntr != null) {
      shapes.push({ type: 'line', xref: 'paper', yref: 'y', x0: 0, x1: 1, y0: medUntr, y1: medUntr, line: { color: '#94a3b8', dash: 'dash', width: 1.2 } })
      annotations.push({ xref: 'paper', yref: 'y', x: 0.02, y: medUntr, xanchor: 'left', yanchor: medUntr > 0.85 ? 'top' : 'bottom', text: `Median untraceable ${pct(medUntr)}`, showarrow: false, font: { size: 10, color: '#94a3b8' } })
    }
    return {
      data: [
        {
          type: 'scatter',
          mode: 'markers',
          x: dots.map((d) => Math.min(d.pooled_ratio ?? 0, 1.5)),
          y: dots.map((d) => d.untraceable_share_pooled),
          text: dots.map((d) => d.name),
          customdata: dots.map((d) => [pct(d.pooled_ratio), pct(d.untraceable_share_pooled)]),
          hovertemplate: '%{text}<br>Spending-to-collection ratio: %{customdata[0]} · Untraceable: %{customdata[1]}<extra></extra>',
          marker: { color: '#475569', size: 5 },
        },
        ...(me ? [{
          type: 'scatter',
          mode: 'markers',
          x: [Math.min(me.pooled_ratio ?? 0, 1.5)],
          y: [me.untraceable_share_pooled],
          customdata: [[pct(me.pooled_ratio), pct(me.untraceable_share_pooled)]],
          marker: { color: '#e05347', size: 13, line: { color: '#fff', width: 1.5 } },
          hovertemplate: `<b>${h.name}</b><br>Spending-to-collection ratio: %{customdata[0]} · Untraceable: %{customdata[1]}<extra></extra>`,
        }] : []),
      ],
      layout: {
        height: 245, margin: { l: 52, r: 14, t: 24, b: 44 }, showlegend: false,
        xaxis: { title: { text: 'spending-to-collection ratio (capped 150%)' }, tickformat: '.0%', range: [0, 1.55] },
        yaxis: { title: { text: 'untraceable share' }, tickformat: '.0%', range: [0, 1.05] },
        shapes,
        annotations,
      },
    }
  }, [p.peer, h.psgc10, h.name, T])

  const ratio = wm.pooled_ratio as number | null
  const untr = wm.untraceable_share_pooled as number | null
  const facts = [
    {
      label: 'Spending',
      text: ratio == null ? 'Not enough complete years to compute a spending-to-collection ratio.'
        : `Spending-to-collection ratio ${pct(ratio)} in FY ${w0}–${w1}; below ${pct(T)} in ${wm.low_years ?? 0} of ${wm.years_valid ?? 0} valid years.`,
      tone: wm.chronic ? 'bad' : 'ok',
    },
    {
      label: 'Traceability',
      text: untr == null ? 'No spending breakdown available.' : `${pct(untr)} of spending was reported under General Administration or "Others", not by school level.`,
      tone: (untr ?? 0) >= 0.9 ? 'bad' : (untr ?? 0) >= 0.5 ? 'mid' : 'ok',
    },
    {
      label: 'Need',
      text: isProv || !n ? 'Not computed for province governments.'
        : `Poverty ${fmtMaybePct(n.poverty_incidence_pct, 0)} · ${fmtMaybeInt(n.learners_per_school)} learners per school · ${php(n.sef_per_learner as number | null)} SEF spent per learner (peers: ${php(p.peer.median_sef_per_learner)}).`,
      tone: (n?.need_gap as number) >= 0.5 ? 'bad' : (n?.need_gap as number) > 0 ? 'mid' : 'ok',
    },
  ]

  return (
    <aside className="drawer wide" role="dialog" aria-label={`Profile of ${h.name}`}>
      <div className="drawer-head">
        <div>
          <p className="eyebrow">{isProv ? 'Province' : 'LGU'} · {peerLabel(h.peer_group)} · PSGC {h.psgc10} · {h.coverage_label ?? '—'}</p>
          <h2>{h.name}</h2>
          <p className="muted small" style={{ margin: '2px 0 0' }}>{TYPE_LABELS[h.lgu_type] ?? h.lgu_type} · {h.province_name ?? h.region_name} · {h.income_class ?? '—'} class</p>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close profile">✕</button>
      </div>

      <div className="verdict" style={{ ['--g' as string]: GROUP_COLORS[h.action_group] }}>
        <div className="verdict-top">
          <span className="dot" />
          <b>{h.action_group}</b>
        </div>
        <dl className="why-next">
          <dt>Why</dt><dd>{GROUP_PLAIN[h.action_group]}</dd>
          <dt>Next step</dt><dd>{p.group_action}. <span className="muted">{PRESETS[preset].followUp}</span></dd>
          <dt>Data</dt><dd>{h.coverage_label ?? 'Coverage not available'} · FY {w0}–{w1}</dd>
        </dl>
        {tags.length > 0 && <div className="chips">{tags.map((t) => <span key={t} className="chip">{tagLabel(t)}</span>)}</div>}
        <p className="disclaimer" style={{ marginTop: 8 }}>{disclaimerText}</p>
      </div>

      <ul className="facts">
        {facts.map((f) => (
          <li key={f.label} className={f.tone}><span>{f.label}</span>{f.text}</li>
        ))}
      </ul>

      <h3 className="evidence-head">Evidence</h3>
      <Evidence title="Yearly SEF indicators · FY 2019–2025">
        <YearlyIndicators profile={p} />
      </Evidence>

          <Evidence title="Money collected vs spent each year">
        <p className="how-read"><b className="c-blue">Blue</b> = SEF collected · <b className="c-orange">amber</b> = SEF spent · <b className="c-red">coral dots</b> = years below {pct(T)} of collections (under the dotted threshold). Shaded window FY {w0}–{w1} counts toward flags.</p>
        <Plot ariaLabel="Collections versus spending by fiscal year" data={series.data} layout={series.layout} />
        <p className="source">Source: BLGF SEF panel, FY 2009–2025, nominal PHP (LGU level). Coral fill = Collected &gt; Spent (collection–spending gap); cool fill = Spent &gt; Collected (spending above collections can be legitimate carry-over balances).</p>
          </Evidence>

          <Evidence title="Why it is flagged for review: risk score breakdown">
        <p className="how-read">Risk score {num(h.risk, 2)} of 1 (higher = more concern among peers){h.risk_rank != null ? ` · overall rank ${int(h.risk_rank)}` : ' · not ranked'}.</p>
        <p className="how-read">Each bar compares {h.name} with the {int(p.peer.size)} {peerLabel(h.peer_group)}. {p.components.S.percentile != null ? `"Worse than ${pct(p.components.S.percentile)}" on low spending means a lower spending-to-collection ratio than ${pct(p.components.S.percentile)} of peers. ` : ''}Weights: {COMPONENTS.map((c) => `${c.label.toLowerCase()} ${pct(p.components[c.key].weight)}`).join(', ')}.</p>
        <Plot ariaLabel="Risk score breakdown" data={comps.data} layout={comps.layout} />
        <p className="source">Source: BLGF SEF FY 2019–2025 · PSA 2023 · DepEd SY 2024–25 · LGU peer percentiles. Missing parts are never filled in.</p>
          </Evidence>

          <Evidence title={`Where the spending went (FY ${p.composition.reference_year} vs FY ${w0}–${w1})`}>
          {compo ? (
            <>
              <Plot ariaLabel="Spending composition" data={compo.data} layout={compo.layout} />
              <p className="source">Source: BLGF SEF panel, FY {p.composition.reference_year} and pooled FY {w0}–{w1} (LGU level, nominal PHP). Elementary + Secondary pooled total: {php(compo.schoolTotal)}.</p>
            </>
          ) : (
            <p className="muted small">No positive SEF spending reported in FY {p.composition.reference_year} or FY {w0}–{w1}.</p>
          )}
          </Evidence>

          <Evidence title="Compared with similar LGUs">
          <Plot ariaLabel="Peer comparison" data={peer.data} layout={peer.layout} />
          <p className="source">Source: BLGF SEF FY {w0}–{w1} · {int(p.peer.size)} {peerLabel(h.peer_group)}. X-axis capped at 150% for display; hover shows true ratio.</p>
          </Evidence>

          {n && (
          <Evidence title="Need gap inputs">
            <table className="kv">
              <tbody>
                <tr><th>Poverty incidence (PSA 2023)</th><td>{fmtMaybePct(n.poverty_incidence_pct, 1)}{n.poverty_cv_gt_20 ? ' · estimate unreliable (CV > 20%)' : ''}</td></tr>
                <tr><th>Public learners per school (SY 2024–25)</th><td>{fmtMaybeInt(n.learners_per_school)}{n.crowding_alert ? ' · crowding alert' : ''}</td></tr>
                <tr><th>Need score (75% poverty, 25% crowding)</th><td>{num(n.need_score as number | null, 2)}</td></tr>
                <tr><th>SEF spent per learner (FY 2022–24 avg)</th><td>{php(n.sef_per_learner as number | null)} · peer median {php(p.peer.median_sef_per_learner)}</td></tr>
                <tr><th>School-level (Elementary + Secondary) per learner (info only)</th><td>{php(n.school_sef_per_learner as number | null)}</td></tr>
                <tr><th>Need gap (need − SEF-per-learner rank)</th><td><b>{signed(n.need_gap as number | null)}</b></td></tr>
              </tbody>
            </table>
            {p.regional_context && (
              <p className="source">Region {String(p.regional_context.region)}: functional literacy {fmtMaybePct(p.regional_context.functional_literacy_pct, 1)} (PSA FLEMMS 2024) — regional context, never this LGU&apos;s own value.</p>
            )}
          </Evidence>
          )}

          <Evidence title="Follow-up rules that fired">
          {p.actions.length ? (
            <ul className="rules">
              {p.actions.map((a, i) => <li key={i}><b>{a.rule.replace(/_/g, ' ')}</b> — {a.follow_up}<small>{a.condition_text}</small></li>)}
            </ul>
          ) : <p className="muted">No rules fired under the current settings.</p>}
          </Evidence>

      <p className="disclaimer">Data {p.context.data_version} · Rules v{p.context.rule_version} · {disclaimerText}</p>
    </aside>
  )
}
