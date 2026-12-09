// Pure geometry for the 3D map: tilt a flat map and extrude each shape by one value (0–1).
import type { GeoJSON } from './api'
import { num, pct, php } from './format'

export const DEFAULT_TILT = 0.75 // vertical foreshortening of the ground plane: 1 is straight from above
const FRAME_TILT = 0.85 // vertical room kept for the ground plane
const HEIGHT_SHARE = 0.12 // at full slider, the top of the scale is this tall, as a share of the map's longer side

export type Indicator3D = {
  key: string
  label: string
  /** API map layer at each level. */
  layer: { region: string; lgu: string }
  /** Value drawn at full height. `values` are the ones in view, for open-ended amounts. */
  max: (values: number[]) => number
  fmt: (v: number) => string
  scale: string
  note: string
}

// 95th percentile in large views, so one very large amount does not flatten everything else.
const upper = (values: number[]) => {
  const sorted = values.filter((v) => v > 0).sort((a, b) => a - b)
  if (!sorted.length) return 1
  return sorted[sorted.length > 20 ? Math.floor(0.95 * (sorted.length - 1)) : sorted.length - 1]
}

// Continuous indicators only. Action groups are categories, so they are shown as color.
export const INDICATORS_3D: Indicator3D[] = [
  { key: 'untraceable', label: 'Untraceable spending share', layer: { region: 'untraceable', lgu: 'untraceable' }, max: () => 1, fmt: (v) => pct(v),
    scale: 'Share of spending, 0–100%, linear', note: 'Taller means more spending was not reported by school level. It does not show how much money was spent.' },
  { key: 'gap', label: 'Collection–spending gap', layer: { region: 'gap_php', lgu: 'gap_php' }, max: upper, fmt: (v) => php(v),
    scale: 'Pesos, linear from ₱0, scaled to the places in view (large views cap at the 95th percentile)', note: 'Taller means a larger same-year difference between collections and spending. Larger places tend to have larger amounts; it is not a cash balance.' },
  { key: 'ratio', label: 'Spending-to-collection ratio', layer: { region: 'pooled_ratio', lgu: 'pooled_ratio' }, max: () => 1.5, fmt: (v) => pct(v),
    scale: 'Ratio, 0–150%, linear (higher values are capped)', note: 'Taller means more was spent relative to collections. Here the short shapes are the ones to check.' },
  { key: 'need', label: 'Need gap', layer: { region: 'need_gap', lgu: 'need_gap' }, max: () => 1, fmt: (v) => num(v, 2),
    scale: '0 to 1, linear; zero and negative values stay flat', note: 'Taller means need is high while little SEF reaches each learner.' },
  { key: 'risk', label: 'Risk score', layer: { region: 'median_risk', lgu: 'risk' }, max: () => 1, fmt: (v) => num(v, 2),
    scale: '0 to 1, linear (regions show the median)', note: 'Taller means a higher peer-relative review priority. It is not a finding of wrongdoing.' },
]

type Pt = [number, number]

export type Prism = {
  id: string
  /** Side walls facing the viewer, split by how much light they catch: [lit, middle, shaded]. Empty when flat. */
  walls: [string, string, string]
  top: string
  /** Middle of the top face and its rough size, used to place name labels. */
  center: Pt
  area: number
}

export type Scene = {
  /** Back-to-front, so nearer shapes paint over farther ones. */
  prisms: Prism[]
  /** Every footprint on the ground, for the shadow under the map. */
  shadow: string
  box: { x: number; y: number; width: number; height: number }
  /** How far the ground shapes reach from the middle in each direction, before rotation. */
  extent: { west: number; east: number; south: number; north: number }
  radius: number
}

export type GroundLabel = { transform: string; fontSize: number }

/**
 * Places lettering flat on the ground, just outside whichever side of the map currently faces the viewer.
 * It turns with the map but never by more than 45° on screen, so it stays readable.
 */
export function groundLabel(scene: Scene, text: string, rotationDeg: number, tilt: number): GroundLabel {
  const side = ((Math.round(rotationDeg / 90) % 4) + 4) % 4 // 0 south, 1 west, 2 north, 3 east faces the viewer
  const { west, east, south, north } = scene.extent
  const distance = [south, west, north, east][side]
  const along = side % 2 === 0 ? west + east : south + north
  const fontSize = Math.max(scene.radius * 0.065, Math.min(scene.radius * 0.12, along / (text.length * 0.75)))
  const snapped = (side * 90 * Math.PI) / 180
  const reach = distance + fontSize * 0.9
  const x = -Math.sin(snapped) * reach
  const y = -Math.cos(snapped) * reach
  const angle = (rotationDeg * Math.PI) / 180
  const sx = x * Math.cos(angle) - y * Math.sin(angle)
  const sy = -(x * Math.sin(angle) + y * Math.cos(angle)) * tilt
  const lean = ((((rotationDeg - side * 90) % 360) + 540) % 360) - 180
  return { transform: `translate(${f(sx)} ${f(sy)}) scale(1 ${f(tilt)}) rotate(${f(-lean)})`, fontSize }
}

function outerRings(geometry: GeoJSON['features'][number]['geometry']): Pt[][] {
  if (geometry.type === 'Polygon') return [(geometry.coordinates as Pt[][])[0]]
  if (geometry.type === 'MultiPolygon') return (geometry.coordinates as Pt[][][]).map((polygon) => polygon[0])
  return []
}

const f = (n: number) => n.toFixed(4)
const ring = (points: Pt[]) => `M${points.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`

/** `valueOf` returns 0–1 of the indicator's scale; `elevation` is the height slider, 0 (flat) to 1. */
export function buildScene(features: GeoJSON['features'], valueOf: (id: string) => number | null, rotationDeg: number, elevation: number, tilt = DEFAULT_TILT, labelRoom = false): Scene | null {
  const shapes = features.flatMap((feature) => outerRings(feature.geometry).map((points) => ({ id: feature.id, points })))
  let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity
  for (const { points } of shapes) {
    for (const [lon, lat] of points) {
      minLon = Math.min(minLon, lon); maxLon = Math.max(maxLon, lon)
      minLat = Math.min(minLat, lat); maxLat = Math.max(maxLat, lat)
    }
  }
  if (!Number.isFinite(minLon)) return null
  const midLon = (minLon + maxLon) / 2
  const midLat = (minLat + maxLat) / 2
  const lonScale = Math.cos((midLat * Math.PI) / 180)
  const angle = (rotationDeg * Math.PI) / 180
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  // Ground position on screen (y grows downward).
  const ground = ([lon, lat]: Pt): Pt => {
    const x = (lon - midLon) * lonScale
    const y = lat - midLat
    return [x * cos - y * sin, -(x * sin + y * cos) * tilt]
  }
  const projected = shapes.map(({ id, points }) => {
    const base = points.map(ground)
    return { id, base, depth: base.reduce((a, p) => a + p[1], 0) / base.length }
  })
  // The frame is a circle around the middle of the map, so it is identical at every angle:
  // rotating or tilting never rescales or shifts the view.
  let radius = 0
  for (const { points } of shapes) {
    for (const [lon, lat] of points) radius = Math.max(radius, Math.hypot((lon - midLon) * lonScale, lat - midLat))
  }
  const halfWidth = ((maxLon - minLon) / 2) * lonScale
  const halfHeight = (maxLat - minLat) / 2
  const below = labelRoom ? radius * 0.45 : 0 // space for the ground lettering
  const fullHeight = radius * 2 * HEIGHT_SHARE
  const pad = radius * 0.04
  const halfDepth = radius * FRAME_TILT

  const shadow = projected.map(({ base }) => ring(base)).join('')
  const prisms = projected.sort((a, b) => a.depth - b.depth).map(({ id, base }) => {
    const value = valueOf(id)
    const lift = value == null ? 0 : Math.max(0, Math.min(1, value)) * fullHeight * elevation
    const top = base.map(([x, y]): Pt => [x, y - lift])
    const walls: [string, string, string] = ['', '', '']
    if (lift > 0) {
      let turn = 0 // sign tells which way the outline runs, so we know which side of an edge is outside
      for (let i = 1; i < base.length; i++) turn += base[i - 1][0] * base[i][1] - base[i][0] * base[i - 1][1]
      const side = turn > 0 ? 1 : -1
      for (let i = 1; i < base.length; i++) {
        const dx = base[i][0] - base[i - 1][0]
        const dy = base[i][1] - base[i - 1][1]
        if (-side * dx <= 0) continue // faces away from the viewer
        const across = (side * dy) / (Math.hypot(dx, dy) || 1) // -1 faces left (toward the light), 1 faces right
        const shade = across < -0.35 ? 0 : across > 0.35 ? 2 : 1
        // Wind every wall the same way so overlapping walls never cancel each other out.
        const [a, b] = dx >= 0 ? [i - 1, i] : [i, i - 1]
        walls[shade] += ring([base[a], base[b], top[b], top[a]])
      }
    }
    const xs = top.map((p) => p[0])
    const ys = top.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    return { id, walls, top: ring(top), center: [(x0 + x1) / 2, (y0 + y1) / 2] as Pt, area: (x1 - x0) * (y1 - y0) }
  })

  // The frame leaves room for full height, so the map does not resize while the slider moves.
  return {
    prisms,
    shadow,
    box: { x: -radius - pad, y: -halfDepth - fullHeight - pad, width: (radius + pad) * 2, height: halfDepth * 2 + fullHeight + pad * 2 + below },
    extent: { west: halfWidth, east: halfWidth, south: halfHeight, north: halfHeight },
    radius,
  }
}
