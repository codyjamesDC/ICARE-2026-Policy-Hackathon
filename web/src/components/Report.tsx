import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Context, Meta, PlaceProfile } from '../api'
import { PRESETS, type Preset } from '../experience'
import { GROUP_PLAIN, TYPE_LABELS, int, num, pct, php, tagLabel } from '../format'
import { paginate } from '../paginate'
import { gapFacts, peerLabel, yearlyRows } from '../profileFacts'

const GAP_MEANING = {
  Spending: 'Was the SEF collected in a year also spent that year?',
  Traceability: 'Can the spending be traced to a school level?',
  Need: 'Does SEF reach learners where need is high?',
}

type Props = { profile: PlaceProfile; sources: Meta['sources']; preset: Preset; generated: Date }

// Compact bars of the same yearly amounts listed in the table below it.
function YearChart({ rows }: { rows: ReturnType<typeof yearlyRows> }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.data?.collections_php ?? 0, r.data?.total_spending_php ?? 0]))
  const W = 660, H = 120, base = H - 18, slot = (W - 56) / rows.length
  const bar = (value: number) => (value / max) * (base - 12)
  return (
    <svg className="report-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="SEF collected and spent by fiscal year">
      <text x="50" y="14" textAnchor="end">{php(max)}</text>
      <text x="50" y={base} textAnchor="end">₱0</text>
      <line x1="56" x2={W} y1={base} y2={base} stroke="#8a97a5" />
      {rows.map((r, i) => {
        const x = 56 + i * slot + slot * 0.18
        const w = slot * 0.3
        const collected = r.data?.collections_php
        const spent = r.data?.total_spending_php
        return (
          <g key={r.fiscalYear}>
            {collected != null && <rect x={x} y={base - bar(collected)} width={w} height={bar(collected)} fill="#235da9" />}
            {spent != null && <rect x={x + w + 2} y={base - bar(spent)} width={w} height={bar(spent)} fill="#e0a03f" />}
            {collected == null && spent == null && <text x={x + w} y={base - 6} textAnchor="middle">n/a</text>}
            <text x={x + w} y={H - 4} textAnchor="middle">{r.fiscalYear}</text>
          </g>
        )
      })}
    </svg>
  )
}

/** Settings, periods, sources and versions, shared by every report. */
export function MethodBlock({ context, sources, children }: { context: Context; sources: Meta['sources']; children?: ReactNode }) {
  const { setting, periods } = context
  const [w0, w1] = setting.window
  const share = (k: string) => pct(setting.weights_normalized[k])
  return (
    <section className="report-keep report-method">
      <h2>Settings, periods and sources</h2>
      <p><b>{context.is_default_setting ? 'Default analysis settings.' : 'Custom analysis settings (they differ from the published defaults).'}</b>{' '}
        Window FY {w0}–{w1} · a low year is below {pct(setting.T)} · chronic at {setting.K} or more low years ·
        weights: spending {share('S')}, traceability {share('T')}, need {share('N')}, year-to-year swings {share('V')} ·
        need mix: poverty {pct(setting.need_weights.poverty)}, crowding {pct(setting.need_weights.crowding)}.</p>
      {children}
      <p><b>Data periods:</b> SEF panel {periods.panel} · SEF per learner {periods.sef_per_learner} · poverty {periods.poverty} · enrolment {periods.enrolment}.</p>
      <p><b>Sources:</b> {(sources ?? []).map((s) => String(s.title ?? s.name ?? s.source)).join('; ')}.</p>
      <p><b>Versions:</b> data {context.data_version} · rules v{context.rule_version}</p>
      <p className="report-note">{context.disclaimer}</p>
    </section>
  )
}

/** The printable pages. Values come straight from the profile; nothing is recalculated here. */
export function ReportDocument({ profile: p, sources, preset, generated }: Props) {
  const h = p.header
  const [w0, w1] = p.context.setting.window
  const rows = yearlyRows(p)
  const tags = h.secondary_tags ?? []
  // Several rules can carry the same data caveat, so each caveat is listed once.
  const caveats = [...new Set(p.actions.flatMap((a) => a.suppression_reason?.split(';') ?? []))].map((c) => c.trim().replace(/_/g, ' ')).filter(Boolean)

  return (
    <article className="report-page">
      <header className="report-head">
        <div>
          <p className="report-brand">EDU-MONEYTOR · Special Education Fund records review</p>
          <h1>{h.name}</h1>
          <p>{TYPE_LABELS[h.lgu_type] ?? h.lgu_type}{h.province_name ? ` · ${h.province_name}` : ''} · {h.region_name} · {h.income_class ?? '—'} income class · PSGC {h.psgc10}</p>
        </div>
        <dl>
          <dt>Report generated</dt><dd>{generated.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}</dd>
          <dt>SEF data scored</dt><dd>FY {w0}–{w1}</dd>
        </dl>
      </header>

      <section className="report-summary">
        <h2>{h.action_group}</h2>
        <dl>
          <dt>Why</dt><dd>{GROUP_PLAIN[h.action_group]}</dd>
          <dt>Suggested follow-up</dt><dd>{p.group_action}. {PRESETS[preset].followUp}</dd>
          <dt>Data coverage</dt><dd>{h.coverage_label ?? 'Not available'} · FY {w0}–{w1}</dd>
          {tags.length > 0 && <><dt>Also noted</dt><dd>{tags.map(tagLabel).join(' · ')}</dd></>}
        </dl>
        <p className="report-note">{p.context.disclaimer}</p>
      </section>

      <section>
        <h2>The three gaps</h2>
        <table>
          <thead><tr><th scope="col">Gap</th><th scope="col">Question</th><th scope="col">What the records show</th></tr></thead>
          <tbody>
            {gapFacts(p).map((f) => <tr key={f.label}><th scope="row">{f.label}</th><td>{GAP_MEANING[f.label]}</td><td>{f.text}</td></tr>)}
          </tbody>
        </table>
        {p.need?.poverty_cv_gt_20 ? <p className="report-fine">The poverty estimate for this LGU is less reliable (coefficient of variation above 20%).</p> : null}
      </section>

      <section className="report-keep">
        <h2>SEF collected and spent, FY 2019–2025</h2>
        <p className="report-legend"><span><i style={{ background: '#235da9' }} />Collected</span><span><i style={{ background: '#e0a03f' }} />Spent</span></p>
        <YearChart rows={rows} />
        <table className="report-years">
          <thead><tr><th scope="col">FY</th><th scope="col" className="num">Collected</th><th scope="col" className="num">Spent</th><th scope="col" className="num">Spending ratio</th><th scope="col" className="num">Traceability share</th><th scope="col">Year status</th></tr></thead>
          <tbody>
            {rows.map(({ fiscalYear, data, status }) => (
              <tr key={fiscalYear}>
                <th scope="row">{fiscalYear}</th>
                <td className="num">{php(data?.collections_php)}</td>
                <td className="num">{php(data?.total_spending_php)}</td>
                <td className="num">{pct(data?.ratio)}</td>
                <td className="num">{pct(data?.untraceable_share)}</td>
                <td>{status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section>
        <h2>Records to check</h2>
        {p.actions.length ? (
          <ul>
            {p.actions.map((a, i) => <li key={i}>{a.follow_up}</li>)}
          </ul>
        ) : <p>No follow-up rules apply under these settings.</p>}
        {caveats.length > 0 && <p className="report-fine">Data caveats: {caveats.join('; ')}.</p>}
      </section>

      <section className="report-keep">
        <h2>How to read this report</h2>
        <ul>
          <li>Flags are prompts to review records. They are not findings of wrongdoing or inefficiency.</li>
          <li>The data cover collections and spending only, not approved budgets, obligations or balances. A same-year difference between the two is not a cash balance.</li>
          <li>A ratio above 100% can be legitimate, for example when carried-over balances are spent.</li>
          <li>Spending under General Administration or “Others” is not necessarily improper; it only cannot be traced to a school level.</li>
          <li>{h.lgu_type === 'province_government'
            ? `Provinces are compared only with each other (${int(p.peer.size)} ${peerLabel(h.peer_group)}). The need measure is not computed for them.`
            : `The need measure compares SEF per learner with similar LGUs (${int(p.peer.size)} ${peerLabel(h.peer_group)}). It is not total school funding and does not measure learning outcomes.`}</li>
        </ul>
      </section>

      <MethodBlock context={p.context} sources={sources}>
        <p>Risk score {num(h.risk, 2)} of 1{h.risk_rank != null ? ` · overall rank ${int(h.risk_rank)}` : ' · not ranked'}.</p>
      </MethodBlock>
    </article>
  )
}

/** Full-page preview with a print button. The browser's print dialog also saves PDFs. */
export function ReportShell({ title, ready, onClose, children }: { title: string; ready: boolean; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const previous = document.title
    document.title = title // becomes the suggested PDF file name
    document.body.classList.add('report-open')
    // Esc closes only the preview, leaving whatever is underneath open.
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      document.title = previous
      document.body.classList.remove('report-open')
      window.removeEventListener('keydown', onKey, true)
    }
  }, [title, onClose])

  const source = useRef<HTMLDivElement>(null)
  const sheets = useRef<HTMLDivElement>(null)
  // Re-flow after every render, e.g. when a region report finishes loading.
  useLayoutEffect(() => {
    if (source.current && sheets.current) paginate(source.current, sheets.current, title)
  })

  return createPortal(
    <div className="report-overlay" role="dialog" aria-modal="true" aria-label={`Preview: ${title}`}>
      <div className="report-toolbar">
        <span>Report preview · A4</span>
        <button type="button" onClick={onClose}>Close</button>
        <button type="button" className="primary" onClick={() => window.print()} disabled={!ready} autoFocus>Print / Save as PDF</button>
      </div>
      <div className="report-source" ref={source} aria-hidden="true">{children}</div>
      <div ref={sheets} />
    </div>,
    document.body,
  )
}

export default function ReportPreview({ onClose, ...props }: Omit<Props, 'generated'> & { onClose: () => void }) {
  const [generated] = useState(() => new Date())
  return (
    <ReportShell title={`SEF report - ${props.profile.header.name}`} ready onClose={onClose}>
      <ReportDocument {...props} generated={generated} />
    </ReportShell>
  )
}
