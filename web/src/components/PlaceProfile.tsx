import { useMemo } from 'react'
import Plot from '../Plot'
import type { PlaceProfile as Profile } from '../api'
import { GROUP_COLORS, TYPE_LABELS, int, num, pct, php, signed, tagLabel } from '../format'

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

const COMPONENT_LABELS: Record<string, string> = {
  S: 'Spending gap (S)',
  T: 'Traceability gap (T)',
  N: 'Need gap (N)',
  V: 'Volatility (V)',
}

type Props = { profile: Profile; disclaimer: string; onClose: () => void }

export default function PlaceProfile({ profile: p, disclaimer, onClose }: Props) {
  const h = p.header
  const T = p.context.setting.T
  const [w0, w1] = p.context.setting.window

  const series = useMemo(() => {
    const yrs = p.series.map((s) => s.fiscal_year)
    const coll = p.series.map((s) => (s.collections_php ?? null))
    const spend = p.series.map((s) => (s.total_spending_php ?? null))
    const thr = p.series.map((s) => (s.collections_php != null ? s.collections_php * T : null))
    const low = p.series.filter((s) => s.low_year)
    const verify = p.series.filter((s) => s.is_zero_spending_verification)
    return {
      data: [
        { x: yrs, y: coll, name: 'Collections (SEF RPT)', type: 'scatter', mode: 'lines+markers', line: { color: '#1f5f8b', width: 2 } },
        { x: yrs, y: spend, name: 'Spending (total)', type: 'scatter', mode: 'lines+markers', line: { color: '#e07b00', width: 2 },
          fill: 'tonexty', fillcolor: 'rgba(224,123,0,0.15)' },
        { x: yrs, y: thr, name: `Threshold: ${pct(T)} of collections`, type: 'scatter', mode: 'lines', line: { color: '#666', dash: 'dash', width: 1 } },
        { x: low.map((s) => s.fiscal_year), y: low.map((s) => s.total_spending_php), name: `Low year (ratio < ${pct(T)})`, type: 'scatter', mode: 'markers',
          marker: { symbol: 'x', size: 11, color: '#b3261e', line: { width: 2 } } },
        { x: verify.map((s) => s.fiscal_year), y: verify.map(() => 0), name: 'Zero spending reported (verify)', type: 'scatter', mode: 'markers',
          marker: { symbol: 'triangle-up', size: 10, color: '#8a8f98' } },
      ],
      layout: {
        height: 300, margin: { l: 60, r: 10, t: 10, b: 40 },
        yaxis: { title: { text: 'PHP' }, tickformat: '~s', rangemode: 'tozero' },
        xaxis: { dtick: 2 },
        legend: { orientation: 'h', y: -0.2, font: { size: 11 } },
        shapes: [{ type: 'rect', xref: 'x', yref: 'paper', x0: w0 - 0.5, x1: w1 + 0.5, y0: 0, y1: 1, fillcolor: 'rgba(31,95,139,0.06)', line: { width: 0 } }],
        annotations: [{ xref: 'x', yref: 'paper', x: (w0 + w1) / 2, y: 1, text: `Scoring window FY ${w0}–${w1}`, showarrow: false, font: { size: 10, color: '#555' } }],
      },
    }
  }, [p.series, T, w0, w1])

  const comps = useMemo(() => {
    const keys = ['S', 'T', 'N', 'V'] as const
    return {
      data: [{
        type: 'bar', orientation: 'h', y: keys.map((k) => COMPONENT_LABELS[k]),
        x: keys.map((k) => p.components[k].contribution ?? 0),
        text: keys.map((k) => p.components[k].percentile == null ? 'not available' : `pctile ${num(p.components[k].percentile, 2)} × weight ${num(p.components[k].weight, 2)}`),
        textposition: 'auto', marker: { color: ['#e07b00', '#5b4fc4', '#0b7a75', '#8a8f98'] },
        hovertemplate: '%{y}: contribution %{x:.3f}<extra></extra>',
      }],
      layout: { height: 190, margin: { l: 140, r: 10, t: 10, b: 30 }, xaxis: { range: [0, 1], title: { text: `Contribution to risk (total ${num(h.risk, 2)})` } } },
    }
  }, [p.components, h.risk])

  const compo = useMemo(() => {
    const entries = Object.entries(p.composition.pooled_window).filter(([, v]) => (v ?? 0) > 0)
    const total = entries.reduce((a, [, v]) => a + (v ?? 0), 0)
    return {
      data: entries.map(([k, v]) => ({
        type: 'bar', orientation: 'h', name: CATEGORY_LABELS[k] ?? k, y: ['Window'], x: [total ? (v ?? 0) / total : 0],
        hovertemplate: `${CATEGORY_LABELS[k] ?? k}: %{x:.0%} (${php(v)})<extra></extra>`,
        marker: { color: k === 'general_admin_php' ? '#5b4fc4' : k === 'others_php' ? '#9c95dc' : k === 'elementary_php' ? '#0b7a75' : k === 'secondary_php' ? '#5fb3ae' : undefined },
      })),
      layout: { barmode: 'stack', height: 140, margin: { l: 60, r: 10, t: 5, b: 30 }, xaxis: { tickformat: '.0%', range: [0, 1] }, legend: { orientation: 'h', y: -0.6, font: { size: 10 } } },
    }
  }, [p.composition])

  const peer = useMemo(() => {
    const dots = p.peer.dots.filter((d) => d.pooled_ratio != null && d.untraceable_share_pooled != null)
    const me = dots.find((d) => d.psgc10 === h.psgc10)
    return {
      data: [
        { type: 'scatter', mode: 'markers', name: `Peers (${p.peer.group})`, x: dots.map((d) => Math.min(d.pooled_ratio ?? 0, 1.5)), y: dots.map((d) => d.untraceable_share_pooled),
          text: dots.map((d) => d.name), hovertemplate: '%{text}<br>ratio %{x:.2f}, untraceable %{y:.0%}<extra></extra>', marker: { color: '#b9c4cc', size: 6 } },
        ...(me ? [{ type: 'scatter', mode: 'markers', name: h.name, x: [Math.min(me.pooled_ratio ?? 0, 1.5)], y: [me.untraceable_share_pooled],
          marker: { color: '#b3261e', size: 13, line: { color: '#000', width: 1 } }, hovertemplate: `${h.name}<extra></extra>` }] : []),
      ],
      layout: {
        height: 260, margin: { l: 55, r: 10, t: 10, b: 45 },
        xaxis: { title: { text: 'Pooled spending-to-collection ratio (capped 1.5)' } }, yaxis: { title: { text: 'Untraceable share' }, tickformat: '.0%' },
        shapes: [
          ...(p.peer.median_pooled_ratio != null ? [{ type: 'line', x0: p.peer.median_pooled_ratio, x1: p.peer.median_pooled_ratio, yref: 'paper', y0: 0, y1: 1, line: { dash: 'dot', color: '#555' } }] : []),
          ...(p.peer.median_untraceable_share != null ? [{ type: 'line', y0: p.peer.median_untraceable_share, y1: p.peer.median_untraceable_share, xref: 'paper', x0: 0, x1: 1, line: { dash: 'dot', color: '#555' } }] : []),
        ],
        showlegend: false,
      },
    }
  }, [p.peer, h.psgc10, h.name])

  const n = p.need
  const wm = p.window_metrics
  const tags = h.secondary_tags ?? []

  return (
    <div className="profile" role="dialog" aria-label={`Profile of ${h.name}`}>
      <div className="profile-head">
        <div>
          <p className="eyebrow">{TYPE_LABELS[h.lgu_type] ?? h.lgu_type} · {h.province_name ?? h.region_name} · {h.income_class ?? '—'} class</p>
          <h2>{h.name}</h2>
          <p className="muted">PSGC {h.psgc10} · peer group {h.peer_group} ({p.peer.size} LGUs) · coverage {String(wm.years_valid ?? '—')} of {String(wm.total_window_years ?? '—')} valid years</p>
        </div>
        <button className="btn" onClick={onClose} aria-label="Close profile">Close ✕</button>
      </div>

      <div className="group-banner" style={{ borderColor: GROUP_COLORS[h.action_group] }}>
        <span className="pill" style={{ background: GROUP_COLORS[h.action_group] }}>{h.action_group}</span>
        <span>{p.group_action}</span>
        <div className="tags">{tags.map((t) => <span key={t} className="tag">{tagLabel(t)}</span>)}</div>
        <p className="disclaimer">{disclaimer}</p>
      </div>

      <div className="kpis">
        <div><span>Risk score</span><b>{num(h.risk, 2)}</b><small>rank {int(h.risk_rank)}</small></div>
        <div><span>Pooled spending-to-collection ratio</span><b>{num(wm.pooled_ratio as number, 2)}</b><small>FY {w0}–{w1}</small></div>
        <div><span>Low years (ratio &lt; {pct(T)})</span><b>{String(wm.low_years ?? '—')}</b><small>{wm.chronic ? 'chronic' : 'not chronic'}</small></div>
        <div><span>Collection–spending gap</span><b>{php(wm.gap_php_total as number)}</b><small>sum of valid years</small></div>
        <div><span>Untraceable share</span><b>{pct(wm.untraceable_share_pooled as number)}</b><small>Gen. Admin + Others</small></div>
        <div><span>Need gap</span><b>{signed(n?.need_gap as number)}</b><small>{h.lgu_type === 'province_government' ? 'not available for provinces' : 'need − SEF/learner rank'}</small></div>
      </div>

      <section>
        <h3>Collections vs spending, FY 2009–2025</h3>
        <Plot ariaLabel="Collections versus spending by fiscal year" data={series.data} layout={series.layout} />
        <p className="source">Source: BLGF SEF panel (PHP, nominal). Shaded area = difference between collections and spending; ✕ = low year in the scoring window. A ratio above 100% can be legitimate (carried-over balances).</p>
      </section>

      <div className="two-col">
        <section>
          <h3>Why this risk score</h3>
          <Plot ariaLabel="Risk score component breakdown" data={comps.data} layout={comps.layout} />
          <p className="source">Peer percentiles within {h.peer_group}; weights {Object.entries(p.context.setting.weights).map(([k, v]) => `${k} ${v}`).join(', ')}. Missing components are never imputed.</p>
        </section>
        <section>
          <h3>Need gap</h3>
          {n ? (
            <table className="mini">
              <tbody>
                <tr><th>Poverty incidence (2023)</th><td>{num(n.poverty_incidence_pct as number, 1)}%{n.poverty_cv_gt_20 ? ' ⚠ CV > 20%' : ''}</td></tr>
                <tr><th>Public learners per school (SY 2024–25)</th><td>{num(n.learners_per_school as number, 0)}{n.crowding_alert ? ' · crowding alert' : ''}</td></tr>
                <tr><th>Need score (75% poverty + 25% crowding)</th><td>{num(n.need_score as number, 2)}</td></tr>
                <tr><th>SEF spending per learner (FY 2022–24 avg)</th><td>{php(n.sef_per_learner as number)} (peer median {php(p.peer.median_sef_per_learner)})</td></tr>
                <tr><th>SEF-per-learner percentile</th><td>{num(n.resource_pct as number, 2)}</td></tr>
                <tr><th>Need gap</th><td><b>{signed(n.need_gap as number)}</b>{(n.need_gap as number) >= 0.5 ? ' — high need, little SEF per learner' : ''}</td></tr>
                <tr><th>Elem + Sec spending per learner (info)</th><td>{php(n.school_sef_per_learner as number)}</td></tr>
              </tbody>
            </table>
          ) : <p className="muted">The Need gap is not computed for province governments (poverty and learners are measured for cities and municipalities).</p>}
          {p.regional_context && (
            <p className="source">
              Regional context ({String(p.regional_context.region)}): functional literacy {num(p.regional_context.functional_literacy_pct as number, 1)}% (FLEMMS 2024),
              poverty {num(p.regional_context.poverty_incidence_pct as number, 1)}% (2023). {String(p.regional_context.note)}
            </p>
          )}
          <p className="source">It measures SEF reaching each learner, not total school funding. Sources: PSA SAE 2023, DepEd enrolment SY 2024–25, BLGF SEF.</p>
        </section>
      </div>

      <div className="two-col">
        <section>
          <h3>Where the spending went (FY {w0}–{w1})</h3>
          <Plot ariaLabel="Spending composition by category" data={compo.data} layout={compo.layout} />
          <p className="source">Share of reported SEF spending by category over valid years. General Administration and Others form the traceability gap.</p>
        </section>
        <section>
          <h3>Compared with peers</h3>
          <Plot ariaLabel="Peer comparison scatter" data={peer.data} layout={peer.layout} />
          <p className="source">Dotted lines = peer medians ({p.peer.group}).</p>
        </section>
      </div>

      <section>
        <h3>Follow-up prompts</h3>
        {p.actions.length ? (
          <ul className="actions">
            {p.actions.map((a, i) => (
              <li key={i}><b>{a.rule.replace(/_/g, ' ')}</b>: {a.follow_up}<br /><small className="muted">Condition: {a.condition_text}{a.suppression_reason ? ` · ${a.suppression_reason}` : ''}</small></li>
            ))}
          </ul>
        ) : <p className="muted">No rules fired for this LGU under the current setting.</p>}
        <p className="disclaimer">{disclaimer}</p>
      </section>
    </div>
  )
}
