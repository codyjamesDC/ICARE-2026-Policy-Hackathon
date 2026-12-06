import type { LguRow } from './api'
import { TYPE_LABELS, int, num, pct, php, signed } from './format'

export type Col = { key: keyof LguRow; label: string; num?: boolean; fmt?: (r: LguRow) => string; core?: boolean; help?: string }

// `core` columns are shown by default; the rest appear with "More columns".
export const LGU_COLUMNS: Col[] = [
  { key: 'risk_rank', label: '#', num: true, fmt: (r) => int(r.risk_rank), core: true },
  { key: 'name', label: 'LGU', core: true },
  { key: 'province_name', label: 'Province', fmt: (r) => r.province_name ?? '—', core: true },
  { key: 'action_group', label: 'Action group', core: true },
  { key: 'risk', label: 'Risk', num: true, fmt: (r) => num(r.risk, 2), core: true, help: 'Weighted mix of the four peer percentiles (0–1)' },
  { key: 'pooled_ratio', label: 'Spent ÷ collected', num: true, fmt: (r) => pct(r.pooled_ratio), core: true, help: 'Pooled spending-to-collection ratio over the scored years' },
  { key: 'untraceable_share_pooled', label: 'Untraceable', num: true, fmt: (r) => pct(r.untraceable_share_pooled), core: true, help: 'Share of spending under General Administration + Others' },
  { key: 'need_gap', label: 'Need gap', num: true, fmt: (r) => signed(r.need_gap), core: true, help: 'Need rank minus SEF-per-learner rank (+ = under-served)' },
  { key: 'gap_php_total', label: 'Gap ₱', num: true, fmt: (r) => php(r.gap_php_total), help: 'Sum of collected minus spent in valid years' },
  { key: 'region_code', label: 'Region', fmt: (r) => r.region_name.replace(/\s*\(.*\)$/, '') },
  { key: 'lgu_type', label: 'Type', fmt: (r) => TYPE_LABELS[r.lgu_type] ?? r.lgu_type },
  { key: 'income_class', label: 'Class', fmt: (r) => r.income_class ?? '—' },
  { key: 'S', label: 'S', num: true, fmt: (r) => num(r.S, 2), help: 'Spending percentile' },
  { key: 'T', label: 'T', num: true, fmt: (r) => num(r.T, 2), help: 'Traceability percentile' },
  { key: 'N', label: 'N', num: true, fmt: (r) => num(r.N, 2), help: 'Need-gap percentile' },
  { key: 'V', label: 'V', num: true, fmt: (r) => num(r.V, 2), help: 'Volatility percentile' },
  { key: 'low_years', label: 'Low yrs', num: true, fmt: (r) => (r.low_years == null ? '—' : String(r.low_years)) },
  { key: 'chronic', label: 'Chronic', fmt: (r) => (r.chronic ? 'yes' : '') },
  { key: 'robust_flag', label: 'Robust', fmt: (r) => (r.robust_flag ? '●' : '') },
  { key: 'coverage_label', label: 'Coverage', fmt: (r) => r.coverage_label ?? '—' },
]
