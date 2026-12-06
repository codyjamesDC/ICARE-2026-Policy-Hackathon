import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Plot from '../Plot'
import type { GeoJSON, Meta } from '../api'
import { GROUP_COLORS, num, pct, php } from '../format'
import { DARK_MAP_STYLE, SCALE } from '../theme'
import { ensureLiftLayers, glOf, lift, scaleColor, type LiftFeature } from '../mapLift'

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
  highlightGroup: string | null
  meta: Meta
  onRegion: (code: string) => void
  onLgu: (psgc: string) => void
}

// Bright = more concern. The pooled spending-to-collection ratio is reversed
// because a LOW ratio is the concern; the Need gap is diverging around 0.
const SCALES: Record<string, { scale: [number, string][]; reverse?: boolean; mid?: number }> = {
  risk: { scale: SCALE.warm },
  pooled_ratio: { scale: SCALE.warm, reverse: true },
  pct_low_years: { scale: SCALE.warm },
  untraceable: { scale: SCALE.purple },
  gap_php: { scale: SCALE.warm },
  need_gap: { scale: SCALE.diverge, mid: 0 },
  pct_chronic: { scale: SCALE.warm },
  median_risk: { scale: SCALE.warm },
  literacy: { scale: SCALE.cool },
  poverty: { scale: SCALE.warm },
  learners_per_school: { scale: SCALE.warm },
  gaa_per_learner: { scale: SCALE.cool },
}

const MAP_CONFIG = { scrollZoom: true }
const TILT = 40
const MISSING = '#3a4a66'
const reduceMotion = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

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

export default function MapView({ level, geo, data, layer, regionFilter, selectedPsgc, highlightGroup, meta, onRegion, onLgu }: Props) {
  const [tilt, setTilt] = useState(true)
  const features = useMemo(() => {
    if (!geo) return []
    if (level === 'lgu' && regionFilter) return geo.features.filter((f) => f.id.slice(0, 2) === regionFilter)
    if (level === 'lgu') return geo.features.filter((f) => (data ? f.id in data.values : true))
    return geo.features
  }, [geo, level, regionFilter, data])

  const fig = useMemo(() => {
    if (!geo || !data || !features.length) return null
    const fc = { type: 'FeatureCollection', features }
    const ids = features.map((f) => f.id)
    const name = (id: string) => data.names[id] ?? id
    const hover = (id: string) => `<b>${name(id)}</b><br>${data.label}: ${fmt(layer, data.values[id])}<extra></extra>`
    const edge = level === 'region' ? { width: 1, color: '#0a1222' } : { width: 0.4, color: '#0a1222' }
    const base = { type: 'choroplethmap', geojson: fc, featureidkey: 'id', marker: { line: edge } }
    const traces: Record<string, unknown>[] = []
    const missing = ids.filter((id) => data.values[id] === null || data.values[id] === undefined)
    const colors: Record<string, string> = {}

    if (layer === 'action_group' || layer === 'crowding_alert') {
      const cats = layer === 'action_group' ? meta.action_groups.map((g) => g.group) : ['Crowded schools', 'Not crowded']
      const colorOf = (c: string) => {
        if (layer === 'crowding_alert') return c === 'Crowded schools' ? '#f2a541' : '#203050'
        if (highlightGroup && c !== highlightGroup) return '#1a2740'
        return GROUP_COLORS[c]
      }
      const catOf = (id: string) => (layer === 'action_group' ? String(data.values[id]) : data.values[id] ? 'Crowded schools' : 'Not crowded')
      for (const id of ids) colors[id] = missing.includes(id) ? MISSING : colorOf(catOf(id))
      for (const c of cats) {
        const loc = ids.filter((id) => !missing.includes(id) && catOf(id) === c)
        if (!loc.length) continue
        traces.push({ ...base, name: `${c} (${loc.length})`, locations: loc, z: loc.map(() => 1), colorscale: [[0, colorOf(c)], [1, colorOf(c)]],
          showscale: false, showlegend: true, hovertemplate: loc.map(hover) })
      }
    } else {
      const loc = ids.filter((id) => !missing.includes(id))
      const s = SCALES[layer] ?? { scale: SCALE.warm }
      const zs = loc.map((id) => data.values[id] as number)
      let lo = Math.min(...zs), hi = Math.max(...zs)
      if (s.mid !== undefined) { const r = Math.max(Math.abs(hi - s.mid), Math.abs(s.mid - lo)); lo = s.mid - r; hi = s.mid + r }
      for (const id of ids) {
        if (missing.includes(id)) { colors[id] = MISSING; continue }
        const t = hi > lo ? ((data.values[id] as number) - lo) / (hi - lo) : 0.5
        colors[id] = scaleColor(s.scale, s.reverse ? 1 - t : t)
      }
      traces.push({ ...base, name: data.label, locations: loc, z: loc.map((id) => data.values[id] as number), colorscale: s.scale, reversescale: !!s.reverse,
        ...(s.mid !== undefined ? { zmid: s.mid } : {}),
        colorbar: { title: { text: data.unit, side: 'right', font: { color: '#8d9ab0' } }, thickness: 10, len: 0.6, x: 0.99, outlinewidth: 0, tickfont: { color: '#8d9ab0' } },
        hovertemplate: loc.map(hover) })
    }
    if (missing.length) {
      traces.push({ ...base, name: `Not available (${missing.length})`, locations: missing, z: missing.map(() => 1), colorscale: [[0, '#3a4a66'], [1, '#3a4a66']],
        showscale: false, showlegend: true, hovertemplate: missing.map(hover), marker: { ...base.marker, opacity: 0.6 } })
    }
    if (selectedPsgc && level === 'lgu' && ids.includes(selectedPsgc)) {
      traces.push({ ...base, name: 'Selected', locations: [selectedPsgc], z: [1], colorscale: [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)']],
        showscale: false, showlegend: false, marker: { line: { width: 3, color: '#ffffff' } }, hoverinfo: 'skip' })
    }
    const v = view(features)
    return {
      colors,
      data: traces,
      layout: {
        map: { style: DARK_MAP_STYLE, center: v.center, zoom: v.zoom, pitch: tilt ? TILT : 0 },
        margin: { l: 0, r: 0, t: 0, b: 0 },
        legend: { orientation: 'h', y: 0.01, x: 0.01, bgcolor: 'rgba(10,18,34,0.85)', font: { size: 11, color: '#c8d3e6' } },
        uirevision: `${level}-${regionFilter ?? 'all'}`,
      },
    }
  }, [geo, data, features, layer, level, regionFilter, selectedPsgc, highlightGroup, meta, tilt])

  // Lift (hover / selected): the area rises a fixed amount. Latest values live in a ref for the map callbacks.
  const live = useRef<{ byId: Map<string, LiftFeature>; colors: Record<string, string>; selected: string | null; hovered: string | null }>(
    { byId: new Map(), colors: {}, selected: null, hovered: null })
  useEffect(() => {
    live.current.byId = new Map(features.map((f) => [f.id, f as LiftFeature]))
    live.current.colors = fig?.colors ?? {}
    live.current.selected = level === 'lgu' ? selectedPsgc : null
  }, [features, fig, level, selectedPsgc])

  const onReady = useCallback((el: HTMLDivElement) => {
    const gl = glOf(el)
    if (!gl) return
    ensureLiftLayers(gl)
    const { byId, colors, selected } = live.current
    const f = selected ? byId.get(selected) ?? null : null
    lift(gl, 'sel', f, f ? colors[f.id] ?? MISSING : null, reduceMotion())
    if (live.current.hovered && !byId.has(live.current.hovered)) lift(gl, 'hover', null, null, true)
  }, [])

  const mapEl = useRef<HTMLDivElement | null>(null)
  const onHover = useCallback((p: { location?: string } | null) => {
    const el = mapEl.current?.querySelector('.map') as HTMLDivElement | null
    const gl = el ? glOf(el) : undefined
    if (!gl) return
    const { byId, colors, selected } = live.current
    const id = p?.location ? String(p.location) : null
    const f = id && id !== selected ? byId.get(id) ?? null : null
    live.current.hovered = f ? f.id : null
    lift(gl, 'hover', f, f ? colors[f.id] ?? MISSING : null, reduceMotion())
  }, [])

  if (!geo || !fig) return <div className="map-empty">Loading map…</div>
  return (
    <div className="map-wrap" ref={mapEl} onMouseLeave={() => onHover(null)}>
      <Plot
        className="map"
        ariaLabel={`Map of ${level === 'region' ? 'regions' : 'cities and municipalities'} shaded by ${data?.label}`}
        data={fig.data}
        layout={fig.layout}
        config={MAP_CONFIG}
        flyKey={`${level}-${regionFilter ?? 'all'}-${tilt ? '3d' : '2d'}`}
        fadeKey={`${level}-${layer}-${highlightGroup ?? ''}`}
        onReady={onReady}
        onHover={onHover}
        onClick={(p) => {
          if (!p.location) return
          if (level === 'region') onRegion(String(p.location))
          else onLgu(String(p.location))
        }}
      />
      <button className="map-toggle" onClick={() => setTilt((t) => !t)} aria-pressed={tilt} title={tilt ? 'Show the map flat' : 'Tilt the map'}>
        {tilt ? '2D' : '3D'}
      </button>
    </div>
  )
}
