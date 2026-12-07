// Thin client for the EDU-MONEYTOR FastAPI service. The browser only displays
// values returned here; all scoring is computed in Python (PRD v1.2 §9).

export type Setting = {
  w_s: number
  w_t: number
  w_n: number
  w_v: number
  t: number
  k: number
  start: number
  end: number
  poverty_weight: number
}

export type Context = {
  level: string
  periods: Record<string, string>
  setting: {
    weights: Record<string, number>
    weights_normalized: Record<string, number | null>
    T: number
    K: number
    window: [number, number]
    need_weights: { poverty: number; crowding: number }
  }
  is_default_setting: boolean
  data_version: string
  rule_version: string
  disclaimer: string
}

export type LguRow = {
  risk_rank: number | null
  psgc10: string
  name: string
  province_name: string | null
  region_code: string
  region_name: string
  lgu_type: string
  income_class: string | null
  peer_group: string | null
  action_group: string
  group_rank: number | null
  secondary_tags: string[] | null
  risk: number | null
  S: number | null
  T: number | null
  N: number | null
  V: number | null
  pooled_ratio: number | null
  low_years: number | null
  years_valid: number | null
  total_window_years: number | null
  coverage_label: string | null
  coverage_eligible: boolean
  chronic: boolean | null
  gap_php_total: number | null
  untraceable_share_pooled: number | null
  need_gap: number | null
  sef_per_learner: number | null
  crowding_alert: boolean | null
  robust_flag: boolean | null
  poverty_incidence_pct: number | null
  learners_per_school: number | null
}

export type Meta = {
  product: string
  defaults: Context['setting']
  min_valid_years: number
  need_gap_threshold: number
  periods: Record<string, string>
  action_groups: { group: string; action: string }[]
  lgu_types: string[]
  regions: { region_code: string; region_short: string; region_name: string }[]
  map_layers: {
    lgu: Record<string, { label: string; unit: string }>
    region: Record<string, { label: string; unit: string; period: string }>
  }
  method: Record<string, string | string[]>
  sources: { name?: string; source?: string; url?: string; [k: string]: unknown }[] | null
  data_version: string
  rule_version: string
  disclaimer: string
}

export function settingFromDefaults(d: Context['setting']): Setting {
  return {
    w_s: d.weights.S,
    w_t: d.weights.T,
    w_n: d.weights.N,
    w_v: d.weights.V,
    t: d.T,
    k: d.K,
    start: d.window[0],
    end: d.window[1],
    poverty_weight: d.need_weights.poverty,
  }
}

function query(params: Record<string, string | number | boolean | null | undefined>): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

const cache = new Map<string, Promise<unknown>>()

export async function getJSON<T>(path: string, params: Record<string, string | number | boolean | null | undefined> = {}): Promise<T> {
  const url = `/api${path}${query(params)}`
  const hit = cache.get(url)
  if (hit) return hit as Promise<T>
  const p = fetch(url)
    .then(async (r) => {
      if (!r.ok) {
        let detail = r.statusText
        try {
          detail = (await r.json()).detail ?? detail
        } catch {
          /* keep statusText */
        }
        throw new Error(`${r.status}: ${detail}`)
      }
      return r.json() as Promise<T>
    })
    .catch((err) => {
      cache.delete(url)
      throw err
    })
  cache.set(url, p)
  if (cache.size > 200) cache.delete(cache.keys().next().value as string)
  return p
}

export const api = {
  meta: () => getJSON<Meta>('/meta'),
  geo: (level: 'lgu' | 'region') => getJSON<GeoJSON>(`/geo/${level}`),
  risk: (s: Setting, f: Record<string, string | number | boolean | null | undefined>) =>
    getJSON<{ context: Context; total: number; rows: LguRow[]; sensitivity: { spearman_vs_current: Record<string, number>; robust_count: number } }>(
      '/risk',
      { ...s, ...f },
    ),
  typology: (s: Setting, region?: string | null) =>
    getJSON<{ context: Context; total: number; groups: { group: string; action: string; count: number; gap_php: number }[] }>(
      '/typology',
      { ...s, per_group: 0, region: region ?? undefined },
    ),
  map: (s: Setting, level: 'lgu' | 'region', layer: string) =>
    getJSON<{ context: Context; layer: string; label: string; unit: string; period: string; values: Record<string, number | string | boolean | null>; names: Record<string, string> }>(
      `/map/${level}`,
      { ...s, layer },
    ),
  regions: (s: Setting) => getJSON<{ context: Context; regions: RegionRow[]; province_governments: Record<string, unknown>[]; notes: string[] }>('/regions', s),
  region: (s: Setting, code: string) => getJSON<RegionProfile>(`/regions/${code}`, { ...s, top: 10 }),
  place: (s: Setting, psgc: string) => getJSON<PlaceProfile>(`/place/${psgc}`, s),
  actions: (s: Setting, f: Record<string, string | number | undefined>) =>
    getJSON<{ context: Context; rule_counts: Record<string, number>; total: number; prompts: ActionPrompt[] }>('/actions', { ...s, ...f }),
}

export type ActionPrompt = {
  psgc10: string
  name: string
  province_name: string | null
  region_code: string
  region_name: string
  lgu_type: string
  income_class?: string | null
  action_group: string
  rule: string
  condition_text: string
  follow_up: string
  suppression_reason: string | null
  rule_version: string
}

export type GeoJSON = {
  type: 'FeatureCollection'
  source?: string
  features: { type: 'Feature'; id: string; properties: { name?: string; region_code?: string }; geometry: { type: string; coordinates: unknown } }[]
}

export type RegionRow = {
  region_code: string
  region_short: string | null
  region_name: string
  lgu_count: number
  eligible_count: number
  chronic_count: number
  pct_chronic: number | null
  pooled_ratio: number | null
  untraceable_share_pooled: number | null
  gap_php_total: number | null
  median_risk: number | null
  need_gap: number | null
  functional_literacy_pct: number | null
  poverty_incidence_pct: number | null
  learners_per_school: number | null
  gaa_per_learner_php: number | null
  nir_status: string | null
  action_group_counts: Record<string, number>
}

export type RegionProfile = {
  context: Context
  summary: RegionRow & Record<string, unknown>
  action_group_counts: Record<string, number>
  action_group_gap_php: Record<string, number>
  top_lgus: LguRow[]
  province_governments: LguRow[]
}

export type PlaceProfile = {
  context: Context
  header: LguRow & { group_rank: number | null }
  group_action: string
  window_metrics: Record<string, number | boolean | string | null>
  components: Record<'S' | 'T' | 'N' | 'V', { percentile: number | null; weight: number | null; contribution: number | null }>
  missing_components: string | string[] | null
  series: {
    fiscal_year: number
    collections_php: number | null
    total_spending_php: number | null
    ratio: number | null
    gap_php: number | null
    is_valid_year: boolean
    low_year: boolean
    reporting_status: string | null
    is_zero_spending_verification: boolean
    untraceable_share: number | null
    school_share: number | null
    modified_z: number | null
    is_unusual_year: boolean | null
  }[]
  composition: { reference_year: number; reference: Record<string, number | null>; pooled_window: Record<string, number | null> }
  peer: {
    group: string
    size: number
    median_pooled_ratio: number | null
    median_untraceable_share: number | null
    median_sef_per_learner: number | null
    dots: { psgc10: string; name: string; pooled_ratio: number | null; untraceable_share_pooled: number | null }[]
  }
  need: Record<string, number | boolean | null> | null
  regional_context: Record<string, number | string | null> | null
  actions: { rule: string; condition_text: string; follow_up: string; suppression_reason: string | null }[]
}
