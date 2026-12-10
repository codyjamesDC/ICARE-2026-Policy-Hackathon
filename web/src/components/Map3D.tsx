import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type { GeoJSON, Meta } from '../api'
import { GROUP_COLORS } from '../format'
import { buildScene, DEFAULT_TILT, groundLabel, type Indicator3D } from '../map3d'
import { scaleColor } from '../mapLift'
import { C, SCALE } from '../theme'

type Values = Record<string, number | string | boolean | null>

export type Map3DData = {
  label: string
  period: string
  /** Raw values of the height indicator. */
  values: Values
  names: Record<string, string>
  /** Action group per LGU; absent at region level. */
  groups: Values | null
}

type Props = {
  level: 'region' | 'lgu'
  geo: GeoJSON | null
  regionFilter: string | null
  data: Map3DData | null
  indicator: Indicator3D
  meta: Meta
  highlightGroup: string | null
  selectedPsgc: string | null
  onRegion: (code: string) => void
  onLgu: (psgc: string) => void
}

const ROTATE_STEP = 30
const MAX_ZOOM = 12
const MIN_TILT = 0.35
const LABEL_ZOOM = 1.8
const REGION_HEIGHT = 0.5 // a region's map rises to this when it opens; the national map starts flat
const RISE_MS = 900
const RISE_DELAY_MS = 350 // let the zoom-in finish first
const WALL_LIGHT = [84, 68, 50] // percent of the top colour kept on lit, middle and shaded walls

type Camera = { zoom: number; x: number; y: number } // x, y: pan offset from the centre
const HOME: Camera = { zoom: 1, x: 0, y: 0 }

// Small shade steps so neighbours in the same action group stay distinguishable.
const shadeStep = (id: string) => [...id].reduce((a, c, i) => a + Number(c) * (i + 3), 0) % 3

export default function Map3D({ level, geo, regionFilter, data, indicator, meta, highlightGroup, selectedPsgc, onRegion, onLgu }: Props) {
  const [rotation, setRotation] = useState(0)
  const [tilt, setTilt] = useState(DEFAULT_TILT)
  const [elevation, setElevation] = useState(0) // height slider, 0 (flat) to 1
  const rise = useRef({ frame: 0, done: false })
  const [camera, setCamera] = useState<Camera>(HOME)
  const [svg, setSvg] = useState<SVGSVGElement | null>(null)
  const [active, setActive] = useState<string | null>(null)
  const [hovering, setHovering] = useState(false) // pointer is over a shape, so show the card
  const card = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; panX: number; panY: number; rotation: number; tilt: number; orbit: boolean; moved: boolean } | null>(null)
  const dragged = useRef(false)

  const features = useMemo(() => {
    if (!geo) return []
    return level === 'lgu' ? geo.features.filter((feature) => feature.id.slice(0, 2) === regionFilter) : geo.features
  }, [geo, level, regionFilter])

  const numbers = useMemo(() => features.map((feature) => data?.values[feature.id]).filter((v): v is number => typeof v === 'number'), [features, data])
  const max = useMemo(() => indicator.max(numbers), [indicator, numbers])

  const scene = useMemo(() => {
    if (!data || !features.length) return null
    const valueOf = (id: string) => (typeof data.values[id] === 'number' ? (data.values[id] as number) / max : null)
    return buildScene(features, valueOf, rotation, elevation, tilt, true)
  }, [features, data, max, rotation, elevation, tilt])

  // On opening a region, its shapes rise from flat so the meaning of height is visible.
  const canRise = level === 'lgu' && data !== null
  useEffect(() => {
    const state = rise.current
    if (!canRise || state.done) return
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const start = performance.now() + (still ? 0 : RISE_DELAY_MS)
    const step = (now: number) => {
      const t = still ? 1 : Math.max(0, Math.min(1, (now - start) / RISE_MS))
      setElevation(REGION_HEIGHT * (1 - Math.pow(1 - t, 3)))
      if (t < 1) state.frame = requestAnimationFrame(step)
      else state.done = true
    }
    state.frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(state.frame)
  }, [canRise])
  const setHeight = (value: number) => {
    cancelAnimationFrame(rise.current.frame)
    rise.current.done = true
    setElevation(value)
  }

  // Wheel zoom keeps the point under the cursor in place. A native listener is needed to stop the page scrolling.
  const box = scene?.box
  const boxRef = useRef(box)
  useEffect(() => { boxRef.current = box }, [box])
  useEffect(() => {
    if (!svg) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const matrix = svg.getScreenCTM()
      const frame = boxRef.current
      if (!matrix || !frame) return
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse())
      setCamera((c) => {
        const zoom = Math.max(1, Math.min(MAX_ZOOM, c.zoom * (event.deltaY < 0 ? 1.2 : 1 / 1.2)))
        if (zoom === 1) return HOME
        const keep = c.zoom / zoom
        const cx = frame.x + frame.width / 2
        const cy = frame.y + frame.height / 2
        return { zoom, x: cx - (point.x + (cx - c.x - point.x) * keep), y: cy - (point.y + (cy - c.y - point.y) * keep) }
      })
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [svg])

  const rows = useMemo(() => {
    if (!data) return []
    return features.map((feature) => {
      const value = data.values[feature.id]
      const group = data.groups?.[feature.id]
      return {
        id: feature.id,
        name: data.names[feature.id] ?? meta.regions.find((r) => r.region_code === feature.id)?.region_short ?? feature.properties.name ?? feature.id,
        value: typeof value === 'number' ? value : null,
        group: group == null ? null : String(group),
      }
    }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || a.name.localeCompare(b.name))
  }, [features, data, meta])
  const byId = useMemo(() => new Map(rows.map((row) => [row.id, row])), [rows])

  if (!data || !geo) return <div className="map-empty">Loading 3D map…</div>
  if (!scene) return <div className="map-empty">No shapes to draw here. Switch to 2D or use search.</div>

  const low = numbers.length ? Math.min(...numbers) : 0
  const high = numbers.length ? Math.max(...numbers) : 0
  const color = (id: string) => {
    const row = byId.get(id)
    if (!row || row.value == null) return C.missing
    // Regions: stretch the color scale from the lowest to the highest region so differences show.
    if (level === 'region') return scaleColor(SCALE.purple, high > low ? 0.12 + 0.88 * ((row.value - low) / (high - low)) : 0.5)
    const base = highlightGroup && row.group !== highlightGroup ? C.dim : (row.group && GROUP_COLORS[row.group]) || C.missing
    return `color-mix(in srgb, ${base} ${100 - shadeStep(id) * 13}%, ${C.shadeMix})`
  }
  const pick = (id: string) => (level === 'region' ? onRegion(id) : onLgu(id))
  const describe = (id: string) => {
    const row = byId.get(id)
    if (!row) return ''
    return `${row.name}: ${row.value == null ? 'not available' : indicator.fmt(row.value)}${row.group ? ` · ${row.group}` : ''}`
  }
  const marked = active ?? selectedPsgc
  const hovered = hovering && active ? byId.get(active) : undefined

  const frame = scene.box
  const width = frame.width / camera.zoom
  const height = frame.height / camera.zoom
  const left = frame.x + (frame.width - width) / 2 - camera.x
  const top = frame.y + (frame.height - height) / 2 - camera.y

  // Names appear once zoomed in; larger shapes get first claim so labels do not overlap.
  const labels: { id: string; x: number; y: number; text: string }[] = []
  const fontSize = Math.max(width / 700, height / 470) * 11
  if (camera.zoom >= LABEL_ZOOM) {
    const seen = new Set<string>()
    for (const prism of [...scene.prisms].sort((a, b) => b.area - a.area)) {
      const [x, y] = prism.center
      if (seen.has(prism.id) || x < left || x > left + width || y < top || y > top + height) continue
      seen.add(prism.id)
      const text = byId.get(prism.id)?.name.split(',')[0] ?? ''
      if (labels.some((l) => Math.abs(l.x - x) < fontSize * 0.28 * (l.text.length + text.length) && Math.abs(l.y - y) < fontSize * 1.2)) continue
      labels.push({ id: prism.id, x, y, text })
    }
  }

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    dragged.current = false
    if (event.button !== 0 && event.button !== 2) return
    // Ctrl (or ⌘) + drag, or right-button drag, turns the view; a plain drag moves it.
    const orbit = event.button === 2 || event.ctrlKey || event.metaKey
    if (orbit) dragged.current = true // a Ctrl+click must not open a profile
    drag.current = { x: event.clientX, y: event.clientY, panX: camera.x, panY: camera.y, rotation, tilt, orbit, moved: false }
  }
  // Moved directly rather than through state, so following the cursor does not redraw the map.
  const placeCard = (event: ReactPointerEvent<SVGSVGElement>) => {
    const element = card.current
    const wrap = element?.parentElement?.getBoundingClientRect()
    if (!element || !wrap) return
    const x = event.clientX - wrap.left
    const y = event.clientY - wrap.top
    element.style.left = `${x + 16 + element.offsetWidth > wrap.width ? x - 16 - element.offsetWidth : x + 16}px`
    element.style.top = `${y + 16}px`
  }
  const onPointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    placeCard(event)
    const start = drag.current
    if (!start) return
    if (event.buttons === 0) { drag.current = null; return } // released outside the map
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (!start.moved && Math.hypot(dx, dy) <= 4) return
    if (!start.moved) event.currentTarget.setPointerCapture(event.pointerId)
    start.moved = true
    dragged.current = true
    if (start.orbit) {
      const turn = dx * 0.15
      const nextTilt = Math.max(MIN_TILT, Math.min(1, start.tilt + dy * 0.0015))
      setRotation((start.rotation + turn) % 360)
      setTilt(nextTilt)
      // When zoomed in, turn around the spot in the middle of the screen instead of the middle of the map.
      setCamera((c) => {
        if (c.zoom === 1) return c
        const cx = frame.x + frame.width / 2
        const cy = frame.y + frame.height / 2
        const gx = cx - start.panX
        const gy = -(cy - start.panY) / start.tilt
        const a = (turn * Math.PI) / 180
        return { ...c, x: cx - (gx * Math.cos(a) - gy * Math.sin(a)), y: cy + (gx * Math.sin(a) + gy * Math.cos(a)) * nextTilt }
      })
      return
    }
    const rect = event.currentTarget.getBoundingClientRect()
    const perPixel = Math.max(width / rect.width, height / rect.height)
    setCamera((c) => ({ ...c, x: start.panX + dx * perPixel, y: start.panY + dy * perPixel }))
  }
  const endDrag = () => { drag.current = null }
  const zoomBy = (factor: number) => setCamera((c) => {
    const zoom = Math.max(1, Math.min(MAX_ZOOM, c.zoom * factor))
    return zoom === 1 ? HOME : { ...c, zoom }
  })
  const reset = () => { setRotation(0); setTilt(DEFAULT_TILT); setCamera(HOME); setHeight(level === 'lgu' ? REGION_HEIGHT : 0) }
  const rotate = (by: number) => { setRotation((r) => (r + by) % 360); setCamera((c) => ({ ...c, x: 0, y: 0 })) }

  const placeName = level === 'region' ? 'Philippines' : meta.regions.find((r) => r.region_code === regionFilter)?.region_short ?? null
  const title = placeName ? groundLabel(scene, placeName, rotation, tilt) : null

  const lifted = marked ? scene.prisms.filter((p) => p.id === marked) : []
  const lift = frame.width / 90 / Math.sqrt(camera.zoom)

  const groupsShown = level === 'lgu' ? meta.action_groups.map((g) => g.group).filter((g) => rows.some((row) => row.group === g && row.value != null)) : []
  const missing = rows.filter((row) => row.value == null).length

  return (
    <div className="map-wrap map3d">
      <label className="elevation">Height
        <input type="range" min={0} max={1} step={0.01} value={elevation} onChange={(e) => setHeight(Number(e.target.value))} aria-label="3D height" />
        <span>{elevation === 0 ? 'Flat' : `${Math.round(elevation * 100)}%`}</span>
      </label>
      <svg ref={setSvg} className="map map3d-svg" viewBox={`${left} ${top} ${width} ${height}`} preserveAspectRatio="xMidYMid meet" role="img"
        aria-label={`3D map. Height shows ${indicator.label}. The same values are listed below the map.`}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onContextMenu={(e) => e.preventDefault()}
        onPointerLeave={() => { setHovering(false); setActive(null) }}>
        <defs>
          <filter id="map3d-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation={frame.width / 130} />
          </filter>
        </defs>
        <g className={level === 'lgu' ? 'map3d-enter' : undefined}>
        <path className="ground-shadow" d={scene.shadow} filter="url(#map3d-blur)" transform={`translate(${frame.width / 110} ${frame.width / 80})`} />
        {/* Map units are degrees, so a small area like NCR needs fonts below 0.1px, which browsers
            do not draw. Labels are set at 100px and scaled down instead. */}
        {title && (
          <g className="ground-label" transform={`${title.transform} scale(${title.fontSize / 100})`}>
            <text className="ground-name" style={{ fontSize: 100 }}>{placeName}</text>
            <text className="ground-count" y={95} style={{ fontSize: 55 }}>{features.length} {level === 'region' ? 'regions' : 'cities & municipalities'}</text>
          </g>
        )}
        {scene.prisms.map((prism, i) => (
          <g key={`${prism.id}-${i}`} className="prism" onPointerEnter={() => { setActive(prism.id); setHovering(true) }}
            onPointerLeave={() => { setActive(null); setHovering(false) }}
            onClick={() => { if (!dragged.current) pick(prism.id) }}>
            {prism.walls.map((d, side) => d && <path key={side} className="wall" d={d} style={{ fill: `color-mix(in srgb, ${color(prism.id)} ${WALL_LIGHT[side]}%, ${C.wallMix})` }} />)}
            <path className="top" d={prism.top} style={{ fill: color(prism.id) }} />
          </g>
        ))}
        {/* The pointed-at shape is redrawn last and raised, so even one hidden behind a taller neighbor can be seen.
            It ignores the pointer, so the original underneath keeps the hover steady. */}
        {marked && lifted.length > 0 && (
          <g key={marked} className="lifted">
            <path className="ground-shadow" d={lifted.map((p) => p.top).join('')} filter="url(#map3d-blur)" />
            <g className="raise" style={{ ['--lift' as string]: `${-lift}px` }}>
              {lifted.map((p, i) => (
                <g key={i}>
                  {p.walls.map((d, side) => d && <path key={side} className="wall" d={d} style={{ fill: `color-mix(in srgb, ${color(p.id)} ${WALL_LIGHT[side]}%, ${C.wallMix})` }} />)}
                  <path className="marked" d={p.top} style={{ fill: color(p.id) }} />
                </g>
              ))}
            </g>
          </g>
        )}
        {labels.map((l) => <text key={l.id} className="map3d-label" transform={`translate(${l.x} ${l.y}) scale(${fontSize / 100})`} style={{ fontSize: 100, strokeWidth: 25 }}>{l.text}</text>)}
        </g>
      </svg>
      {/* Always mounted so it can be positioned before it is shown. */}
      <div ref={card} className={`map3d-card${hovered ? ' show' : ''}`} aria-hidden>
        {hovered && (
          <>
            <b>{hovered.name}</b>
            <span>{indicator.label}: <strong>{hovered.value == null ? 'not available' : indicator.fmt(hovered.value)}</strong></span>
            {hovered.group && <span><i className="dot" style={{ background: GROUP_COLORS[hovered.group] }} /> {hovered.group}</span>}
            <small>{level === 'region' ? 'Click to open this region' : 'Click to open its profile'}</small>
          </>
        )}
      </div>
      <div className="map-controls">
        <button type="button" onClick={() => rotate(-ROTATE_STEP)} aria-label="Rotate left" title="Rotate left">⟲</button>
        <button type="button" onClick={() => rotate(ROTATE_STEP)} aria-label="Rotate right" title="Rotate right">⟳</button>
        <button type="button" onClick={() => zoomBy(1.3)} aria-label="Zoom in" title="Zoom in">+</button>
        <button type="button" onClick={() => zoomBy(1 / 1.3)} aria-label="Zoom out" title="Zoom out">−</button>
        <button type="button" onClick={reset}>Reset</button>
      </div>
      <p className="map3d-readout" aria-live="polite">{marked && byId.has(marked) ? describe(marked) : 'Scroll to zoom · drag to move · Ctrl+drag or right-drag to rotate and tilt.'}</p>

      <div className="map3d-key">
        <div className="height-key">
          <b>Height = {indicator.label}</b>
          <span className="muted">{indicator.scale} · {data.period}</span>
          <div className="height-bars" aria-hidden>
            {[0.25, 0.5, 0.75, 1].map((v) => <span key={v}><i style={{ height: v * 36 }} />{indicator.fmt(v * max)}</span>)}
          </div>
          <span className="muted">{indicator.note}</span>
        </div>
        <div className="map-color-key" aria-label="Map color key">
          <b>{level === 'lgu' ? 'Color = action group (small shade differences only separate neighbors)' : numbers.length ? `Color: ${indicator.fmt(low)} (lightest) to ${indicator.fmt(high)} (darkest)` : 'Color'}</b>
          {groupsShown.map((g) => <span key={g}><i style={{ background: GROUP_COLORS[g] }} />{g}</span>)}
          {missing > 0 && <span><i style={{ background: C.missing }} />Not available, drawn flat ({missing})</span>}
        </div>
      </div>

      <details className="more compact">
        <summary>List all {rows.length} {level === 'region' ? 'regions' : 'cities and municipalities'} (includes any hidden behind taller shapes)</summary>
        <ul className="map3d-list">
          {rows.map((row) => (
            <li key={row.id}>
              <button type="button" className="link" onClick={() => pick(row.id)} onFocus={() => setActive(row.id)} onBlur={() => setActive(null)}
                onPointerEnter={() => setActive(row.id)} onPointerLeave={() => setActive(null)}>{row.name}</button>
              <span>{row.group && <i className="dot" style={{ background: GROUP_COLORS[row.group] }} title={row.group} />} {row.value == null ? 'Not available' : indicator.fmt(row.value)}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  )
}
