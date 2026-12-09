// Wording shared by the on-screen profile and the printable report, so the two always agree.
import type { PlaceProfile } from './api'
import { num, pct, php } from './format'

const fmtPct = (v: unknown, digits: number) => (typeof v === 'number' && !Number.isNaN(v) ? `${num(v, digits)}%` : '—')
const fmtInt = (v: unknown) => (typeof v === 'number' && !Number.isNaN(v) ? num(v, 0) : '—')

/** 'municipality__1st' -> '1st-class municipalities' */
export function peerLabel(g: string | null | undefined): string {
  if (!g) return 'similar LGUs'
  const [type, cls] = g.split('__')
  const plural: Record<string, string> = {
    municipality: 'municipalities', component_city: 'component cities', highly_urbanized_city: 'highly urbanized cities',
    independent_component_city: 'independent component cities', province_government: 'provinces',
  }
  const t = plural[type] ?? type.replace(/_/g, ' ')
  return cls ? `${cls.replace(/_/g, '–')}-class ${t}` : t
}

export type Fact = { label: 'Spending' | 'Traceability' | 'Need'; text: string; tone: 'bad' | 'mid' | 'ok' }

/** One plain sentence for each of the three gaps. */
export function gapFacts(p: PlaceProfile): Fact[] {
  const T = p.context.setting.T
  const [w0, w1] = p.context.setting.window
  const wm = p.window_metrics
  const n = p.need
  const ratio = wm.pooled_ratio as number | null
  const untr = wm.untraceable_share_pooled as number | null
  return [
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
      text: p.header.lgu_type === 'province_government' || !n ? 'Not computed for province governments.'
        : `Poverty ${fmtPct(n.poverty_incidence_pct, 0)} · ${fmtInt(n.learners_per_school)} learners per school · ${php(n.sef_per_learner as number | null)} SEF spent per learner (peers: ${php(p.peer.median_sef_per_learner)}).`,
      tone: (n?.need_gap as number) >= 0.5 ? 'bad' : (n?.need_gap as number) > 0 ? 'mid' : 'ok',
    },
  ]
}

/** FY 2019–2025 rows with the same status wording wherever they are shown. */
export function yearlyRows(p: PlaceProfile) {
  const [start, end] = p.context.setting.window
  return Array.from({ length: 7 }, (_, index) => {
    const fiscalYear = 2019 + index
    const data = p.series.find((year) => year.fiscal_year === fiscalYear)
    const flags = [
      data?.is_zero_spending_verification ? 'Verify reported ₱0 spending' : null,
      data?.is_valid_year && data.low_year ? `Below ${pct(p.context.setting.T)}` : null,
      data?.is_unusual_year ? 'Unusual vs peers' : null,
      !data ? 'No source row' : !data.is_valid_year ? (data.reporting_status?.replace(/_/g, ' ') || 'Not valid for scoring') : null,
      fiscalYear < start || fiscalYear > end ? 'Outside scoring window' : null,
    ].filter(Boolean)
    return { fiscalYear, data, status: flags.length ? flags.join(' · ') : 'Valid year' }
  })
}
