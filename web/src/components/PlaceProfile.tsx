import { useMemo } from 'react'
import Plot from '../Plot'
import type { PlaceProfile as Profile } from '../api'
import { GROUP_COLORS, GROUP_PLAIN, TYPE_LABELS, int, num, pct, php, signed, tagLabel } from '../format'
import { C } from '../theme'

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
  general_admin_php: '#a78bfa', others_php: '#6d5fd3', elementary_php: '#00bf63', secondary_php: '#4ade80',
}

const COMPONENTS = [
  { key: 'S', label: 'Low spending', hint: 'spends little of what it collects' },
  { key: 'T', label: "Can't be traced", hint: 'spending not reported by school level' },
  { key: 'N', label: 'Need vs funding', hint: 'high need, little SEF per learner' },
  { key: 'V', label: 'Year-to-year swings', hint: 'its spending rate jumps up and down' },
] as const

type Props = { profile: Profile; disclaimer: string; onClose: () => void }

const ordinal = (n: number) => {
  const v = n % 100
  return `${n}${v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
}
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

export default function PlaceProfile({ profile: p, disclaimer, onClose }: Props) {
  const h = p.header
  const T = p.context.setting.T
  const [w0, w1] = p.context.setting.window
  const wm = p.window_metrics
  const n = p.need
  const tags = h.secondary_tags ?? []
  const isProv = h.lgu_type === 'province_government'

  const series = useMemo(() => {
    const yrs = p.series.map((s) => s.fiscal_year)
    const low = p.series.filter((s) => s.low_year && s.fiscal_year >= w0 && s.fiscal_year <= w1)
    const verify = p.series.filter((s) => s.is_zero_spending_verification)
    const unusual = p.series.filter((s) => s.is_unusual_year)
    return {
      data: [
        { x: yrs, y: p.series.map((s) => s.collections_php), name: 'Collected', type: 'scatter', mode: 'lines', line: { color: '#4ea8de', width: 2.5, shape: 'spline', smoothing: 0.4 } },
        { x: yrs, y: p.series.map((s) => s.total_spending_php), name: 'Spent', type: 'scatter', mode: 'lines', fill: 'tonexty', fillcolor: 'rgba(255,90,79,0.16)',
          line: { color: '#f2a541', width: 2.5, shape: 'spline', smoothing: 0.4 } },
        { x: yrs, y: p.series.map((s) => (s.collections_php != null ? s.collections_php * T : null)), name: `${pct(T)} of collected`, type: 'scatter', mode: 'lines',
          line: { color: '#5b6880', dash: 'dot', width: 1.2 } },
        { x: low.map((s) => s.fiscal_year), y: low.map((s) => s.total_spending_php), name: `Spent under ${pct(T)} (low year)`, type: 'scatter', mode: 'markers',
          marker: { size: 9, color: '#ff5a4f', line: { color: C.bg, width: 1.5 } } },
        ...(verify.length ? [{ x: verify.map((s) => s.fiscal_year), y: verify.map(() => 0), name: '₱0 spent reported (verify)', type: 'scatter', mode: 'markers',
          marker: { symbol: 'triangle-up', size: 9, color: '#8d9ab0' } }] : []),
        ...(unusual.length ? [{ x: unusual.map((s) => s.fiscal_year), y: unusual.map((s) => s.total_spending_php), name: 'Unusual year vs peers', type: 'scatter', mode: 'markers',
          marker: { symbol: 'diamond-open', size: 13, color: '#c4b5fd', line: { width: 2 } } }] : []),
      ],
      layout: {
        height: 280, margin: { l: 50, r: 10, t: 10, b: 30 },
        yaxis: { tickformat: '~s', tickprefix: '₱', rangemode: 'tozero' }, xaxis: { dtick: 2 },
        legend: { orientation: 'h', y: -0.15 },
        hovermode: 'x unified',
        shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: w0 - 0.5, x1: w1 + 0.5, y0: 0, y1: 1, fillcolor: 'rgba(45,212,191,0.05)', line: { width: 0 } }],
        annotations: [{ xref: 'x', yref: 'paper', x: (w0 + w1) / 2, y: 1.02, text: `scored years FY ${w0}–${w1}`, showarrow: false, font: { size: 10, color: C.muted } }],
      },
    }
  }, [p.series, T, w0, w1])

  const comps = useMemo(() => ({
    data: [{
      type: 'bar', orientation: 'h',
      y: COMPONENTS.map((c) => c.label).reverse(),
      x: COMPONENTS.map((c) => p.components[c.key].contribution ?? 0).reverse(),
      customdata: COMPONENTS.map((c) => [c.hint, p.components[c.key].percentile, p.components[c.key].weight]).reverse(),
      hovertemplate: '<b>%{y}</b>: %{customdata[0]}<br>worse than %{customdata[1]:.0%} of similar LGUs<extra></extra>',
      marker: { color: ['#64748b', '#00bf63', '#a78bfa', '#f2a541'] },
      text: COMPONENTS.map((c) => (p.components[c.key].percentile == null ? 'no data' : `worse than ${pct(p.components[c.key].percentile)}`)).reverse(),
      textposition: 'outside', textfont: { color: C.muted, size: 11 }, cliponaxis: false,
    }],
    layout: { height: 185, margin: { l: 130, r: 100, t: 5, b: 42 }, xaxis: { range: [0, 0.6], title: { text: 'points added to the risk score' } }, bargap: 0.35 },
  }), [p.components])

  const compo = useMemo(() => {
    const entries = Object.entries(p.composition.pooled_window).filter(([, v]) => (v ?? 0) > 0)
    const total = entries.reduce((a, [, v]) => a + (v ?? 0), 0)
    return {
      data: entries.map(([k, v]) => ({
        type: 'bar', orientation: 'h', name: CATEGORY_LABELS[k] ?? k, y: [''], x: [total ? (v ?? 0) / total : 0],
        hovertemplate: `${CATEGORY_LABELS[k] ?? k}: %{x:.0%} (${php(v)})<extra></extra>`,
        marker: { color: CATEGORY_COLORS[k] ?? '#3a4a66' },
      })),
      layout: { barmode: 'stack', height: 110, margin: { l: 10, r: 10, t: 5, b: 25 }, xaxis: { tickformat: '.0%', range: [0, 1] }, legend: { orientation: 'h', y: -0.9 }, showlegend: true },
    }
  }, [p.composition])

  const peer = useMemo(() => {
    const dots = p.peer.dots.filter((d) => d.pooled_ratio != null && d.untraceable_share_pooled != null)
    const me = dots.find((d) => d.psgc10 === h.psgc10)
    return {
      data: [
        { type: 'scatter', mode: 'markers', x: dots.map((d) => Math.min(d.pooled_ratio ?? 0, 1.5)), y: dots.map((d) => d.untraceable_share_pooled),
          text: dots.map((d) => d.name), hovertemplate: '%{text}<br>spent %{x:.0%} of collected · %{y:.0%} untraceable<extra></extra>', marker: { color: '#3a4a5c', size: 5 } },
        ...(me ? [{ type: 'scatter', mode: 'markers', x: [Math.min(me.pooled_ratio ?? 0, 1.5)], y: [me.untraceable_share_pooled],
          marker: { color: '#ff5a4f', size: 13, line: { color: '#fff', width: 1.5 } }, hovertemplate: `${h.name}<extra></extra>` }] : []),
      ],
      layout: {
        height: 230, margin: { l: 50, r: 10, t: 5, b: 40 }, showlegend: false,
        xaxis: { title: { text: 'share of collections spent (capped 150%)' }, tickformat: '.0%' }, yaxis: { title: { text: 'untraceable' }, tickformat: '.0%' },
      },
    }
  }, [p.peer, h.psgc10, h.name])

  const ratio = wm.pooled_ratio as number | null
  const untr = wm.untraceable_share_pooled as number | null
  const facts = [
    {
      label: 'Spending',
      text: ratio == null ? 'Not enough complete years to judge spending.'
        : `Spent ${pct(ratio)} of the SEF it collected in FY ${w0}–${w1}; below ${pct(T)} in ${wm.low_years ?? 0} of ${wm.years_valid ?? 0} years.`,
      tone: wm.chronic ? 'bad' : 'ok',
    },
    {
      label: 'Traceability',
      text: untr == null ? 'No spending breakdown available.' : `${pct(untr)} of spending was reported as General Administration or "Others", not by school level.`,
      tone: (untr ?? 0) >= 0.9 ? 'bad' : (untr ?? 0) >= 0.5 ? 'mid' : 'ok',
    },
    {
      label: 'Need',
      text: isProv || !n ? 'Not computed for province governments.'
        : `Poverty ${num(n.poverty_incidence_pct as number, 0)}% · ${num(n.learners_per_school as number, 0)} learners per school · ${php(n.sef_per_learner as number)} SEF spent per learner (peers: ${php(p.peer.median_sef_per_learner)}).`,
      tone: (n?.need_gap as number) >= 0.5 ? 'bad' : (n?.need_gap as number) > 0 ? 'mid' : 'ok',
    },
  ]

  return (
    <aside className="drawer wide" role="dialog" aria-label={`Profile of ${h.name}`}>
      <div className="drawer-head">
        <div>
          <p className="eyebrow">{TYPE_LABELS[h.lgu_type] ?? h.lgu_type} · {h.province_name ?? h.region_name} · {h.income_class ?? '—'} class</p>
          <h2>{h.name}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="Close profile">✕</button>
      </div>

      <div className="verdict" style={{ ['--g' as string]: GROUP_COLORS[h.action_group] }}>
        <div className="verdict-top">
          <span className="dot" />
          <b>{h.action_group}</b>
          <span className="muted" title="Risk runs from 0 (least concern) to 1 (most), compared with similar LGUs only">
            · risk {num(h.risk, 2)} of 1 · {h.risk_rank != null ? `${ordinal(h.risk_rank)} highest of ${int(p.peer.size)} ${peerLabel(h.peer_group)}` : 'not ranked'}
          </span>
        </div>
        <p>{GROUP_PLAIN[h.action_group]} <span className="muted">Suggested follow-up: {p.group_action}.</span></p>
        {tags.length > 0 && <div className="chips">{tags.map((t) => <span key={t} className="chip">{tagLabel(t)}</span>)}</div>}
      </div>

      <ul className="facts">
        {facts.map((f) => (
          <li key={f.label} className={f.tone}><span>{f.label}</span>{f.text}</li>
        ))}
      </ul>

      <section className="block">
        <h3>Money collected vs spent each year</h3>
        <p className="how-read"><b className="c-blue">Blue</b> = SEF collected · <b className="c-orange">orange</b> = SEF spent · <b className="c-red">red dots</b> = years it spent less than {pct(T)} of what it collected (below the dashed line). Only the shaded years, FY {w0}–{w1}, count toward the flags.</p>
        <Plot ariaLabel="Collections versus spending by fiscal year" data={series.data} layout={series.layout} />
        <p className="source">BLGF SEF panel, nominal PHP. Shaded = gap between collected and spent. Spending above collections can be legitimate (carried-over balances).</p>
      </section>

      <section className="block">
        <h3>Why it is flagged: what makes up the risk score</h3>
        <p className="how-read">Each bar compares {h.name} with the {int(p.peer.size)} {peerLabel(h.peer_group)}. {p.components.S.percentile != null ? `"Worse than ${pct(p.components.S.percentile)}" on low spending means it spends a smaller share of its collections than ${pct(p.components.S.percentile)} of them. ` : ''} Longer bars add more to the score; the parts are weighted {COMPONENTS.map((c) => `${c.label.toLowerCase()} ${pct(p.components[c.key].weight)}`).join(', ')}.</p>
        <Plot ariaLabel="Risk score breakdown" data={comps.data} layout={comps.layout} />
        <p className="source">Bar length = how it ranks among similar LGUs × that part's weight. Missing parts are never filled in.</p>
      </section>

      <details className="more">
        <summary>More detail: spending breakdown, peers, need inputs, follow-up rules</summary>
        <section className="block">
          <h3>Where the spending went (FY {w0}–{w1})</h3>
          <Plot ariaLabel="Spending composition" data={compo.data} layout={compo.layout} />
        </section>
        <section className="block">
          <h3>Compared with similar LGUs</h3>
          <Plot ariaLabel="Peer comparison" data={peer.data} layout={peer.layout} />
        </section>
        {n && (
          <section className="block">
            <h3>Need gap inputs</h3>
            <table className="kv">
              <tbody>
                <tr><th>Poverty incidence (PSA 2023)</th><td>{num(n.poverty_incidence_pct as number, 1)}%{n.poverty_cv_gt_20 ? ' · estimate unreliable (CV > 20%)' : ''}</td></tr>
                <tr><th>Public learners per school (SY 2024–25)</th><td>{num(n.learners_per_school as number, 0)}{n.crowding_alert ? ' · crowded' : ''}</td></tr>
                <tr><th>Need score (75% poverty, 25% crowding)</th><td>{num(n.need_score as number, 2)}</td></tr>
                <tr><th>SEF spent per learner (FY 2022–24 avg)</th><td>{php(n.sef_per_learner as number)} · peer median {php(p.peer.median_sef_per_learner)}</td></tr>
                <tr><th>Need gap (need − SEF-per-learner rank)</th><td><b>{signed(n.need_gap as number)}</b></td></tr>
              </tbody>
            </table>
            {p.regional_context && (
              <p className="source">Region {String(p.regional_context.region)}: functional literacy {num(p.regional_context.functional_literacy_pct as number, 1)}% (FLEMMS 2024) — regional context, not this LGU's own value.</p>
            )}
          </section>
        )}
        <section className="block">
          <h3>Follow-up rules that fired</h3>
          {p.actions.length ? (
            <ul className="rules">
              {p.actions.map((a, i) => <li key={i}><b>{a.rule.replace(/_/g, ' ')}</b> — {a.follow_up}<small>{a.condition_text}</small></li>)}
            </ul>
          ) : <p className="muted">No rules fired under the current settings.</p>}
        </section>
      </details>

      <p className="disclaimer">{disclaimer}</p>
    </aside>
  )
}
