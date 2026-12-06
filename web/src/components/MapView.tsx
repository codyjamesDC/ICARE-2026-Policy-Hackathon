import { useMemo } from 'react'
import Plot from '../Plot'
import type { GeoJSON, Meta } from '../api'
import { GROUP_COLORS, num, pct, php } from '../format'

type MapData = {
  label: string
  unit: string
  period: string
  values: Record<string, number | string | boolean | null>
  names: Record<string, string>
}

type Props = {
  level: 'region' | 'lgu'
  geo: GeoJSON | null
  data: MapData | null
  layer: string
  regionFilter: string | null
  selectedPsgc: string | null
  meta: Meta
  onRegion: (code: string) => void
  onLgu: (psgc: string) => void
}

// Explicit colour scales (Plotly's named "YlOrRd" etc. run dark-to-light, which
// would make LOW values look worst). Warm = more concern. For the pooled
// spending-to-collection ratio a LOW value is the concern, so it is reversed.
const WARM: [number, string][] = [[0, '#fff7bc'], [0.35, '#fec44f'], [0.7, '#f03b20'], [1, '#99000d']]
const COOL: [number, string][] = [[0, '#f7fcf0'], [0.5, '#7bccc4'], [1, '#084081']]
const PURPLE: [number, string][] = [[0, '#f2f0f7'], [0.5, '#9e9ac8'], [1, '#3f007d']]
const DIVERGE: [number, string][] = [[0, '#2166ac'], [0.5, '#f7f7f7'], [1, '#b2182b']]
const SCALES: Record<string, { scale: [number, string][]; reverse?: boolean; mid?: number }> = {
  risk: { scale: WARM },
  pooled_ratio: { scale: WARM, reverse: true },
  pct_low_years: { scale: WARM },
  untraceable: { scale: PURPLE },
  gap_php: { scale: WARM },
  need_gap: { scale: DIVERGE, mid: 0 },
  pct_chronic: { scale: WARM },
  median_risk: { scale: WARM },
  literacy: { scale: COOL },
  poverty: { scale: WARM },
  learners_per_school: { scale: WARM },
  gaa_per_learner: { scale: COOL },
}

function fmt(layer: string, v: unknown): string {
  if (v === null || v === undefined) return 'not available'
  if (typeof v !== 'number') return String(v)
  if (['pooled_ratio', 'risk', 'median_risk', 'need_gap'].includes(layer)) return num(v, 2)
  if (['pct_low_years', 'untraceable', 'pct_chronic'].includes(layer)) return pct(v)
  if (['gap_php', 'gaa_per_learner'].includes(layer)) return php(v)
  if (['literacy', 'poverty'].includes(layer)) return `${v.toFixed(1)}%`
  return num(v, 0)
}

function bbox(features: GeoJSON['features']): [number, number, number, number] | null {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  const walk = (c: unknown): void => {
    if (Array.isArray(c) && typeof c[0] === 'number') {
      const [x, y] = c as number[]
      if (x < minX) minX = x
      if (x > maxX) maxX = x
      if (y < minY) minY = y
      if (y > maxY) maxY = y
    } else if (Array.isArray(c)) c.forEach(walk)
  }
  features.forEach((f) => walk(f.geometry.coordinates))
  return Number.isFinite(minX) ? [minX, minY, maxX, maxY] : null
}

function view(features: GeoJSON['features']) {
  const b = bbox(features)
  if (!b) return { center: { lon: 122, lat: 12 }, zoom: 4.3 }
  const span = Math.max(b[2] - b[0], (b[3] - b[1]) * 1.3, 0.05)
  return { center: { lon: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2 }, zoom: Math.max(4, Math.min(10, Math.log2(360 / span) + 0.35)) }
}

export default function MapView({ level, geo, data, layer, regionFilter, selectedPsgc, meta, onRegion, onLgu }: Props) {
  const features = useMemo(() => {
    if (!geo) return []
    if (level === 'lgu' && regionFilter) return geo.features.filter((f) => f.id.slice(0, 2) === regionFilter)
    if (level === 'lgu') return geo.features.filter((f) => data ? f.id in data.values : true)
    return geo.features
  }, [geo, level, regionFilter, data])

  const fig = useMemo(() => {
    if (!geo || !data || !features.length) return null
    const fc = { type: 'FeatureCollection', features }
    const ids = features.map((f) => f.id)
    const name = (id: string) => data.names[id] ?? id
    const hover = (id: string) => `<b>${name(id)}</b><br>${data.label}: ${fmt(layer, data.values[id])}<extra></extra>`
    const base = { type: 'choroplethmap', geojson: fc, featureidkey: 'id', marker: { line: { width: level === 'region' ? 1 : 0.3, color: '#ffffff' } } }
    const traces: Record<string, unknown>[] = []
    const missing = ids.filter((id) => data.values[id] === null || data.values[id] === undefined)

    if (layer === 'action_group' || layer === 'crowding_alert') {
      const cats = layer === 'action_group' ? meta.action_groups.map((g) => g.group) : ['Crowding alert', 'No alert']
      const colorOf = (c: string) => (layer === 'action_group' ? GROUP_COLORS[c] : c === 'Crowding alert' ? '#d1495b' : '#dfe7e2')
      const catOf = (id: string) => (layer === 'action_group' ? String(data.values[id]) : data.values[id] ? 'Crowding alert' : 'No alert')
      for (const c of cats) {
        const loc = ids.filter((id) => !missing.includes(id) && catOf(id) === c)
        if (!loc.length) continue
        traces.push({ ...base, name: `${c} (${loc.length})`, locations: loc, z: loc.map(() => 1), colorscale: [[0, colorOf(c)], [1, colorOf(c)]],
          showscale: false, showlegend: true, hovertemplate: loc.map(hover) })
      }
    } else {
      const loc = ids.filter((id) => !missing.includes(id))
      const s = SCALES[layer] ?? { scale: WARM }
      traces.push({ ...base, name: data.label, locations: loc, z: loc.map((id) => data.values[id] as number), colorscale: s.scale, reversescale: !!s.reverse,
        ...(s.mid !== undefined ? { zmid: s.mid } : {}),
        colorbar: { title: { text: `${data.unit}`, side: 'right' }, thickness: 12, len: 0.75 }, hovertemplate: loc.map(hover) })
    }
    if (missing.length) {
      traces.push({ ...base, name: `Not available (${missing.length})`, locations: missing, z: missing.map(() => 1), colorscale: [[0, '#d9d9d9'], [1, '#d9d9d9']],
        showscale: false, showlegend: true, hovertemplate: missing.map(hover), marker: { ...base.marker, opacity: 0.6 } })
    }
    if (selectedPsgc && level === 'lgu' && ids.includes(selectedPsgc)) {
      traces.push({ ...base, name: 'Selected', locations: [selectedPsgc], z: [1], colorscale: [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)']],
        showscale: false, showlegend: false, marker: { line: { width: 3, color: '#111' } }, hoverinfo: 'skip' })
    }
    const v = view(features)
    return {
      data: traces,
      layout: {
        map: { style: 'white-bg', center: v.center, zoom: v.zoom },
        margin: { l: 0, r: 0, t: 0, b: 0 },
        legend: { orientation: 'h', y: 0, x: 0, bgcolor: 'rgba(255,255,255,0.85)', font: { size: 11 } },
        uirevision: `${level}-${regionFilter ?? 'all'}`,
        paper_bgcolor: '#eef3f6',
      },
    }
  }, [geo, data, features, layer, level, regionFilter, selectedPsgc, meta])

  if (!geo) return <div className="map-empty">Loading map…</div>
  if (!fig) return <div className="map-empty">Loading map values…</div>
  return (
    <Plot
      className="map"
      ariaLabel={`Map of ${level === 'region' ? 'regions' : 'cities and municipalities'} shaded by ${data?.label}`}
      data={fig.data}
      layout={fig.layout}
      config={{ scrollZoom: true }}
      onClick={(p) => {
        if (!p.location) return
        if (level === 'region') onRegion(String(p.location))
        else onLgu(String(p.location))
      }}
    />
  )
}
