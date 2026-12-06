import type { LguRow } from './api'
import { TYPE_LABELS, int, num, pct, php, signed } from './format'

export const LGU_COLUMNS: { key: keyof LguRow; label: string; num?: boolean; fmt?: (r: LguRow) => string }[] = [
  { key: 'risk_rank', label: 'Rank', num: true, fmt: (r) => int(r.risk_rank) },
  { key: 'name', label: 'LGU' },
  { key: 'province_name', label: 'Province', fmt: (r) => r.province_name ?? '—' },
  { key: 'region_code', label: 'Region', fmt: (r) => r.region_name.replace(/\s*\(.*\)$/, '') },
  { key: 'lgu_type', label: 'Type', fmt: (r) => TYPE_LABELS[r.lgu_type] ?? r.lgu_type },
  { key: 'income_class', label: 'Class', fmt: (r) => r.income_class ?? '—' },
  { key: 'action_group', label: 'Action group' },
  { key: 'risk', label: 'Risk', num: true, fmt: (r) => num(r.risk, 2) },
  { key: 'S', label: 'S', num: true, fmt: (r) => num(r.S, 2) },
  { key: 'T', label: 'T', num: true, fmt: (r) => num(r.T, 2) },
  { key: 'N', label: 'N', num: true, fmt: (r) => num(r.N, 2) },
  { key: 'V', label: 'V', num: true, fmt: (r) => num(r.V, 2) },
  { key: 'pooled_ratio', label: 'Pooled ratio', num: true, fmt: (r) => num(r.pooled_ratio, 2) },
  { key: 'low_years', label: 'Low yrs', num: true, fmt: (r) => (r.low_years == null ? '—' : String(r.low_years)) },
  { key: 'chronic', label: 'Chronic', fmt: (r) => (r.chronic ? 'yes' : '') },
  { key: 'gap_php_total', label: 'Gap PHP', num: true, fmt: (r) => php(r.gap_php_total) },
  { key: 'untraceable_share_pooled', label: 'Untraceable', num: true, fmt: (r) => pct(r.untraceable_share_pooled) },
  { key: 'need_gap', label: 'Need gap', num: true, fmt: (r) => signed(r.need_gap) },
  { key: 'robust_flag', label: 'Robust', fmt: (r) => (r.robust_flag ? '●' : '') },
  { key: 'coverage_label', label: 'Coverage', fmt: (r) => r.coverage_label ?? '—' },
]
