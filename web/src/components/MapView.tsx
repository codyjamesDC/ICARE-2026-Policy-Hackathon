import { useCallback, useEffect, useMemo, useRef, type CSSProperties } from 'react'
import Plot from '../Plot'
import type { GeoJSON, Meta } from '../api'
import { GROUP_COLORS, num, pct, php } from '../format'
import { DARK_MAP_STYLE, SCALE } from '../theme'

type MapData = {
  label: string
  unit: string
  period: string
  values: Record<string, number | string | boolean | null>
  names: Record<string, string>
}

export type MapViewProps = {
  level: 'region' | 'lgu'
  geo: GeoJSON | null
  regionGeo?: GeoJSON | null
  geoRegion?: GeoJSON | null
  data: MapData | null
  layer: string
  regionFilter: string | null
  selectedPsgc: string | null
  highlightGroup: string | null
  meta: Meta
  onRegion: (code: string | null) => void
  onLgu: (psgc: string) => void
}

type SubplotMap = {
  zoomIn: () => void
  zoomOut: () => void
  jumpTo: (opts: { center: [number, number]; zoom: number; pitch: number }) => void
  on: (event: 'click', listener: (event: MapClickEvent) => void) => void
  off: (event: 'click', listener: (event: MapClickEvent) => void) => void
  queryRenderedFeatures: (point: { x: number; y: number }) => { layer?: { type?: string } }[]
}

type MapClickEvent = { point: { x: number; y: number } }

// Bright = more concern. The pooled spending-to-collection ratio is reversed
// because a LOW ratio is the concern; the Need gap is diverging around 0.
const SCALES: Record<string, { scale: [number, string][]; reverse?: boolean; mid?: number; clampP95?: boolean }> = {
  risk: { scale: SCALE.warm },
  pooled_ratio: { scale: SCALE.warm, reverse: true },
  pct_low_years: { scale: SCALE.warm },
  untraceable: { scale: SCALE.purple },
  gap_php: { scale: SCALE.warm, clampP95: true },
  need_gap: { scale: SCALE.diverge, mid: 0 },
  pct_chronic: { scale: SCALE.warm },
  median_risk: { scale: SCALE.warm },
  literacy: { scale: SCALE.cool },
  poverty: { scale: SCALE.warm },
  learners_per_school: { scale: SCALE.warm },
  gaa_per_learner: { scale: SCALE.cool },
}

// Wheel input zooms the map while the pointer is over it; its fixed size keeps
// the surrounding dashboard from shifting when the map view changes.
const MAP_CONFIG = { scrollZoom: true, doubleClickZoom: true }
const MISSING = '#222b38'

const ctrlBtnStyle: CSSProperties = {
  height: 28,
  width: 28,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 'var(--radius)',
  border: '1px solid var(--line)',
  background: 'var(--panel)',
  color: 'var(--text)',
  fontFamily: 'var(--font-sans)',
  fontSize: '0.78rem',
  fontWeight: 600,
  cursor: 'pointer',
  lineHeight: 1,
}

const isTruthy = (v: unknown) => (typeof v === 'string' ? v !== 'false' && v !== '0' && v !== '' : Boolean(v))

function fmt(layer: string, v: unknown): string {
  if (v === null || v === undefined) return 'not available'
  if (layer === 'crowding_alert') return isTruthy(v) ? 'Crowded schools (top 25%)' : 'Not crowded'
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

export default function MapView({ level, geo, regionGeo, geoRegion, data, layer, regionFilter, selectedPsgc, highlightGroup, meta, onRegion, onLgu }: MapViewProps) {
  const mapEl = useRef<HTMLDivElement | null>(null)
  const clickMap = useRef<SubplotMap | null>(null)
  const currentClick = useRef(onRegion)
  const bgRegionGeo = regionGeo ?? geoRegion ?? null

  useEffect(() => {
    currentClick.current = onRegion
  }, [onRegion])

  const clearOnBlankClick = useCallback((event: MapClickEvent) => {
    const featuresAtClick = clickMap.current?.queryRenderedFeatures(event.point) ?? []
    if (!featuresAtClick.some((feature) => feature.layer?.type === 'fill')) {
      // Plotly's click handler runs after this MapLibre listener and may select
      // a nearby outline. Clear on the next task so the blank click wins.
      window.setTimeout(() => currentClick.current(null), 0)
    }
  }, [])

  useEffect(() => () => {
    clickMap.current?.off('click', clearOnBlankClick)
    clickMap.current = null
  }, [clearOnBlankClick])

  const features = useMemo(() => {
    if (!geo) return []
    if (level === 'lgu' && regionFilter) return geo.features.filter((f) => f.id.slice(0, 2) === regionFilter)
    if (level === 'lgu') return geo.features.filter((f) => (data ? f.id in data.values : true))
    return geo.features
  }, [geo, level, regionFilter, data])

  const featureIds = useMemo(() => new Set(features.map((f) => f.id)), [features])
  const regionIds = useMemo(() => new Set(bgRegionGeo?.features.map((f) => f.id) ?? []), [bgRegionGeo])
  const defaultView = useMemo(() => view(features), [features])

  const fig = useMemo(() => {
    if (!geo || !features.length) return null
    const fc = { type: 'FeatureCollection', features }
    const ids = features.map((f) => f.id)

    if (level === 'region') {
      return {
        data: [{
          type: 'choroplethmap',
          geojson: fc,
          featureidkey: 'id',
          locations: ids,
          z: ids.map(() => 1),
          colorscale: [[0, '#101722'], [1, '#101722']],
          showscale: false,
          showlegend: false,
          marker: { line: { width: 1.2, color: '#6b8098' } },
          hovertemplate: ids.map((id) => {
            const regionName = meta.regions.find((r) => r.region_code === id)?.region_name ?? id
            return `<b>${regionName}</b><br>Click to explore cities and municipalities<extra></extra>`
          }),
        }],
        layout: {
          map: { style: DARK_MAP_STYLE, center: defaultView.center, zoom: defaultView.zoom, pitch: 0 },
          margin: { l: 0, r: 0, t: 0, b: 0 },
          uirevision: 'region-overview',
        },
      }
    }

    if (!data) return null
    const name = (id: string) => data.names[id] ?? id
    const hover = (id: string) =>
      `<b>${name(id)}</b><br>${data.label}: <b>${fmt(layer, data.values[id])}</b><br><span style="color:#9aa7b8;font-size:11px">${data.unit} · ${data.period}</span><extra></extra>`
    const edge = { width: 0.4, color: '#0b1017' }
    const base = { type: 'choroplethmap', geojson: fc, featureidkey: 'id', marker: { line: edge } }
    const traces: Record<string, unknown>[] = []

    if (level === 'lgu' && bgRegionGeo?.features.length) {
      const rIds = bgRegionGeo.features.map((f) => f.id)
      traces.push({
        type: 'choroplethmap',
        geojson: bgRegionGeo,
        featureidkey: 'id',
        locations: rIds,
        z: rIds.map(() => 0),
        colorscale: [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)']],
        showscale: false,
        showlegend: false,
        hovertemplate: rIds.map((id) => {
          const regionName = meta.regions.find((r) => r.region_code === id)?.region_short ?? id
          return `<b>${regionName}</b><br>Click to switch region<extra></extra>`
        }),
        marker: { line: { width: 0.9, color: '#263142' } },
      })
    }

    const missing = ids.filter((id) => data.values[id] === null || data.values[id] === undefined)

    if (layer === 'action_group' || layer === 'crowding_alert') {
      const cats = layer === 'action_group' ? meta.action_groups.map((g) => g.group) : ['Crowded schools', 'Not crowded']
      const colorOf = (c: string) => {
        if (layer === 'crowding_alert') return c === 'Crowded schools' ? '#d9923b' : '#263142'
        if (highlightGroup && c !== highlightGroup) return '#18202b'
        return GROUP_COLORS[c]
      }
      const catOf = (id: string) => (layer === 'action_group' ? String(data.values[id]) : isTruthy(data.values[id]) ? 'Crowded schools' : 'Not crowded')
      for (const c of cats) {
        const loc = ids.filter((id) => !missing.includes(id) && catOf(id) === c)
        if (!loc.length) continue
        traces.push({
          ...base,
          name: `${c} (${loc.length})`,
          locations: loc,
          z: loc.map(() => 1),
          colorscale: [[0, colorOf(c)], [1, colorOf(c)]],
          showscale: false,
          showlegend: true,
          hovertemplate: loc.map(hover),
        })
      }
    } else {
      const loc = ids.filter((id) => !missing.includes(id))
      const s = SCALES[layer] ?? { scale: SCALE.warm }
      const zs = loc.map((id) => data.values[id] as number)
      let lo = zs.length ? Math.min(...zs) : 0
      let hi = zs.length ? Math.max(...zs) : 1
      let cappedP95 = false
      if (s.mid !== undefined) {
        const r = Math.max(Math.abs(hi - s.mid), Math.abs(s.mid - lo))
        lo = s.mid - r
        hi = s.mid + r
      } else if (s.clampP95 && zs.length > 5) {
        const sorted = [...zs].sort((a, b) => a - b)
        const p95 = sorted[Math.min(sorted.length - 1, Math.floor(0.95 * (sorted.length - 1)))]
        if (p95 > lo && p95 < hi) {
          hi = p95
          cappedP95 = true
        }
      }
      traces.push({
        ...base,
        name: data.label,
        locations: loc,
        z: zs,
        colorscale: s.scale,
        reversescale: !!s.reverse,
        ...(s.mid !== undefined ? { zmid: s.mid } : {}),
        ...(zs.length ? { zauto: false, zmin: lo, zmax: hi } : {}),
        colorbar: {
          title: { text: cappedP95 ? `${data.unit} (capped at 95th pct)` : data.unit, side: 'right', font: { color: '#9aa7b8', size: 11 } },
          thickness: 10,
          len: 0.55,
          x: 0.99,
          y: 0.45,
          yanchor: 'middle',
          outlinewidth: 0,
          tickfont: { color: '#9aa7b8', size: 10 },
        },
        hovertemplate: loc.map(hover),
      })
    }

    if (missing.length) {
      traces.push({
        ...base,
        name: `Not available (${missing.length})`,
        locations: missing,
        z: missing.map(() => 1),
        colorscale: [[0, MISSING], [1, MISSING]],
        showscale: false,
        showlegend: true,
        hovertemplate: missing.map(hover),
        marker: { ...base.marker, opacity: 0.75 },
      })
    }

    // Lightweight single-feature outline for the selected LGU.
    if (level === 'lgu' && selectedPsgc) {
      const selFeature = features.find((f) => f.id === selectedPsgc)
      if (selFeature) {
        traces.push({
          type: 'choroplethmap',
          geojson: { type: 'FeatureCollection', features: [selFeature] },
          featureidkey: 'id',
          locations: [selFeature.id],
          z: [0],
          colorscale: [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0)']],
          showscale: false,
          showlegend: false,
          hoverinfo: 'skip',
          marker: { line: { width: 2.5, color: '#edf1f5' } },
        })
      }
    }

    return {
      data: traces,
      layout: {
        map: { style: DARK_MAP_STYLE, center: defaultView.center, zoom: defaultView.zoom, pitch: 0 },
        margin: { l: 0, r: 0, t: 0, b: 0 },
        legend: {
          orientation: 'h',
          y: 0.01,
          x: 0.01,
          bgcolor: 'rgba(11,16,23,0.86)',
          bordercolor: '#263142',
          borderwidth: 1,
          font: { size: 11, color: '#edf1f5' },
        },
        uirevision: `${level}-${regionFilter ?? 'all'}`,
      },
    }
  }, [geo, bgRegionGeo, data, features, defaultView, layer, level, regionFilter, selectedPsgc, highlightGroup, meta])

  const mapGl = () => {
    const el = mapEl.current?.querySelector('.map') as (HTMLDivElement & { _fullLayout?: { map?: { _subplot?: { map?: SubplotMap } } } }) | null
    return el?._fullLayout?.map?._subplot?.map
  }

  const onMapReady = () => {
    const map = mapGl()
    if (!map || map === clickMap.current) return
    clickMap.current?.off('click', clearOnBlankClick)
    map.on('click', clearOnBlankClick)
    clickMap.current = map
  }

  if (!geo || !fig) return <div className="map-empty">Loading map…</div>
  return (
    <div className="map-wrap" ref={mapEl}>
      <Plot
        className="map"
        ariaLabel={level === 'region' ? 'Map of Philippine region boundaries' : `Map of cities and municipalities shaded by ${data?.label}`}
        data={fig.data}
        layout={fig.layout}
        config={MAP_CONFIG}
        onReady={onMapReady}
        onClick={(p) => {
          if (!p.location) return
          const id = String(p.location)
          if (level === 'region') onRegion(id)
          else if (featureIds.has(id)) onLgu(id)
          else if (regionIds.has(id)) onRegion(id)
        }}
      />
      <div
        className="map-controls"
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          zIndex: 2,
          display: 'flex',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <button type="button" style={ctrlBtnStyle} onClick={() => mapGl()?.zoomIn()} aria-label="Zoom in" title="Zoom in">
          +
        </button>
        <button type="button" style={ctrlBtnStyle} onClick={() => mapGl()?.zoomOut()} aria-label="Zoom out" title="Zoom out">
          −
        </button>
        <button
          type="button"
          style={{ ...ctrlBtnStyle, width: 'auto', padding: '0 9px' }}
          onClick={() => mapGl()?.jumpTo({ center: [defaultView.center.lon, defaultView.center.lat], zoom: defaultView.zoom, pitch: 0 })}
          aria-label="Reset map view"
          title="Reset map view"
        >
          Reset
        </button>
      </div>
    </div>
  )
}
