import { useState } from 'react'
import { api, type LguRow, type Meta, type RegionProfile, type Setting } from '../api'
import { GROUP_PLAIN, int, num, pct, php, signed } from '../format'
import { useAsync } from '../hooks'
import { MethodBlock, ReportShell } from './Report'

const FLAGGED = ['Priority review', 'Technical assistance', 'National support candidate', 'Reporting fix']

type Props = { region: RegionProfile; rows: LguRow[]; meta: Meta; generated: Date }

function LguList({ rows }: { rows: LguRow[] }) {
  return (
    <table>
      <thead><tr><th scope="col" className="num">#</th><th scope="col">City / municipality</th><th scope="col">Province</th><th scope="col" className="num">Spending ratio</th><th scope="col" className="num">Untraceable</th><th scope="col" className="num">Collection–spending gap</th><th scope="col">Coverage</th></tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.psgc10}>
            <td className="num">{i + 1}</td>
            <th scope="row">{r.name}</th>
            <td>{r.province_name ?? '—'}</td>
            <td className="num">{pct(r.pooled_ratio)}</td>
            <td className="num">{pct(r.untraceable_share_pooled)}</td>
            <td className="num">{php(r.gap_php_total)}</td>
            <td>{r.coverage_label ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

/** One region on paper. Province governments hold a separate fund, so they are listed apart and never added in. */
export function RegionReportDocument({ region, rows, meta, generated }: Props) {
  const s = region.summary
  const [w0, w1] = region.context.setting.window
  const name = s.region_short ?? s.region_name
  const local = rows.filter((r) => r.lgu_type !== 'province_government')
  const provinces = rows.filter((r) => r.lgu_type === 'province_government')
  const inGroup = (group: string) => local.filter((r) => r.action_group === group).sort((a, b) => (a.group_rank ?? Infinity) - (b.group_rank ?? Infinity) || a.name.localeCompare(b.name))
  const unverified = inGroup('Insufficient data')
  const flagged = FLAGGED.reduce((n, g) => n + (region.action_group_counts[g] ?? 0), 0)
  const gaaNote = s.nir_status === 'combined_vi_vii_nir' ? ' (Regions VI, VII and NIR combined)' : s.nir_status === 'not_separately_appropriated' ? ' (not separately appropriated)' : ''

  return (
    <article className="report-page">
      <header className="report-head">
        <div>
          <p className="report-brand">EDU-MONEYTOR · Special Education Fund regional summary</p>
          <h1>{name}</h1>
          <p>{s.region_name} · {int(local.length)} cities and municipalities · {int(provinces.length)} province governments</p>
        </div>
        <dl>
          <dt>Report generated</dt><dd>{generated.toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}</dd>
          <dt>SEF data scored</dt><dd>FY {w0}–{w1}</dd>
        </dl>
      </header>

      <section className="report-summary">
        <h2>{int(flagged)} of {int(local.length)} cities and municipalities are flagged for review</h2>
        <dl>
          <dt>Spending ratio</dt><dd>{pct(s.pooled_ratio)} spending-to-collection ratio, FY {w0}–{w1}</dd>
          <dt>Collection–spending gap</dt><dd>{php(s.gap_php_total)} (same-year differences added up; not a cash balance)</dd>
          <dt>Traceability</dt><dd>{pct(s.untraceable_share_pooled)} of spending reported under General Administration or “Others”</dd>
          <dt>Repeated low spending</dt><dd>{pct(s.pct_chronic)} of eligible cities and municipalities</dd>
        </dl>
        <p className="report-note">{region.context.disclaimer}</p>
      </section>

      <section className="report-keep">
        <h2>Action groups</h2>
        <table>
          <thead><tr><th scope="col">Group</th><th scope="col" className="num">LGUs</th><th scope="col" className="num">Collection–spending gap</th><th scope="col">Suggested follow-up</th></tr></thead>
          <tbody>
            {meta.action_groups.map((g) => (
              <tr key={g.group}>
                <th scope="row">{g.group}</th>
                <td className="num">{int(region.action_group_counts[g.group] ?? 0)}</td>
                <td className="num">{php(region.action_group_gap_php[g.group] ?? 0)}</td>
                <td>{g.action}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="report-keep">
        <h2>Regional context</h2>
        <p>Regional need gap {signed(s.need_gap)} · poverty {s.poverty_incidence_pct == null ? '—' : `${num(s.poverty_incidence_pct, 1)}%`} (2023) ·
          functional literacy {s.functional_literacy_pct == null ? '—' : `${num(s.functional_literacy_pct, 1)}%`} (2024) ·
          {' '}{s.learners_per_school == null ? '—' : int(s.learners_per_school)} learners per public school (SY 2024–25) ·
          DepEd budget per learner {php(s.gaa_per_learner_php)} (FY 2024){gaaNote}.</p>
        <p className="report-fine">These are regional values. They never stand in for a city’s or municipality’s own figures.</p>
      </section>

      {FLAGGED.map((group) => {
        const list = inGroup(group)
        if (!list.length) return null
        return (
          <section key={group}>
            <h2>{group} ({int(list.length)})</h2>
            <p>{GROUP_PLAIN[group]}</p>
            <LguList rows={list} />
          </section>
        )
      })}

      {unverified.length > 0 && (
        <section>
          <h2>Records to verify first ({int(unverified.length)})</h2>
          <p>Too few complete years to assign an action group: {unverified.map((r) => `${r.name}${r.coverage_label ? ` (${r.coverage_label})` : ''}`).join(', ')}.</p>
        </section>
      )}

      {provinces.length > 0 && (
        <section className="report-keep">
          <h2>Province governments (separate fund)</h2>
          <table>
            <thead><tr><th scope="col">Province</th><th scope="col">Action group</th><th scope="col" className="num">Spending ratio</th><th scope="col" className="num">Untraceable</th><th scope="col">Coverage</th></tr></thead>
            <tbody>
              {provinces.map((r) => <tr key={r.psgc10}><th scope="row">{r.name}</th><td>{r.action_group}</td><td className="num">{pct(r.pooled_ratio)}</td><td className="num">{pct(r.untraceable_share_pooled)}</td><td>{r.coverage_label ?? '—'}</td></tr>)}
            </tbody>
          </table>
        </section>
      )}

      <section className="report-keep">
        <h2>How to read this report</h2>
        <ul>
          <li>Flags are prompts to review records. They are not findings of wrongdoing or inefficiency.</li>
          <li>The data cover collections and spending only, not approved budgets, obligations or balances.</li>
          <li>Each LGU is compared with similar LGUs. Numbering is the order within its action group.</li>
          <li>LGUs with no major flag are counted above but not listed. The CSV export lists every LGU.</li>
          <li>Open an LGU’s own report for its yearly figures and the records to request.</li>
        </ul>
      </section>

      <MethodBlock context={region.context} sources={meta.sources} />
    </article>
  )
}

export default function RegionReportPreview({ code, setting, meta, onClose }: { code: string; setting: Setting; meta: Meta; onClose: () => void }) {
  const [generated] = useState(() => new Date())
  const q = useAsync(async () => {
    const [region, list] = await Promise.all([
      api.region(setting, code),
      api.risk(setting, { level: 'all', region: code, limit: 2000, sort: 'risk_rank' }),
    ])
    return { region, rows: list.rows }
  }, `region-report-${code}-${JSON.stringify(setting)}`)
  const data = q.loading ? null : q.data
  const name = meta.regions.find((r) => r.region_code === code)?.region_short ?? code
  return (
    <ReportShell title={`SEF regional report - ${name}`} ready={data !== null && !q.error} onClose={onClose}>
      {data && !q.error
        ? <RegionReportDocument region={data.region} rows={data.rows} meta={meta} generated={generated} />
        : <article className="report-page"><p>{q.error ? `The report could not be prepared (${q.error}).` : 'Preparing report…'}</p></article>}
    </ReportShell>
  )
}
