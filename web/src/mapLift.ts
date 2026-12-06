// "Lift" effect for the map: the hovered area and the selected area rise a fixed amount (not
// data-driven) as a MapLibre fill-extrusion drawn on top of Plotly's flat choropleth.
// The height is set per zoom level so the lift looks the same size (~14 px) at any zoom.

export type GlMap = {
  getCenter(): { lng: number; lat: number }
  getZoom(): number
  getPitch(): number
  stop(): void
  flyTo(o: Record<string, unknown>): void
  getSource(id: string): { setData(d: unknown): void } | undefined
  addSource(id: string, s: unknown): void
  getLayer(id: string): unknown
  addLayer(l: unknown): void
  moveLayer(id: string): void
  setPaintProperty(layer: string, prop: string, v: unknown): void
}

export const glOf = (el: HTMLElement) =>
  (el as unknown as { _fullLayout?: { map?: { _subplot?: { map?: GlMap } } } })._fullLayout?.map?._subplot?.map

export type LiftFeature = { id: string; geometry: unknown }
type Kind = 'hover' | 'sel'

const LAYER: Record<Kind, string> = { hover: 'lift-hover', sel: 'lift-sel' }
const EMPTY = { type: 'FeatureCollection', features: [] }
const LIFT_PX = 18
const DURATION = 240

type Slot = { id: string | null; color: string | null; t: number; raf: number }
const states = new WeakMap<GlMap, Record<Kind, Slot>>()
const stateOf = (gl: GlMap) => {
  let s = states.get(gl)
  if (!s) {
    s = { hover: { id: null, color: null, t: 0, raf: 0 }, sel: { id: null, color: null, t: 0, raf: 0 } }
    states.set(gl, s)
  }
  return s
}

// Height in metres that shows as LIFT_PX on screen, as a zoom expression (constant on-screen size).
function heightExpr(gl: GlMap, t: number) {
  const m0 = LIFT_PX * 156543 * Math.cos((gl.getCenter().lat * Math.PI) / 180)
  const stops: number[] = []
  for (let z = 0; z <= 22; z++) stops.push(z, t * (m0 / 2 ** z))
  return ['interpolate', ['linear'], ['zoom'], ...stops]
}

/** Create the lift layers if needed and keep them above Plotly's layers. Safe to call after every re-render. */
export function ensureLiftLayers(gl: GlMap) {
  for (const k of ['sel', 'hover'] as Kind[]) {
    const id = LAYER[k]
    if (!gl.getSource(id)) gl.addSource(id, { type: 'geojson', data: EMPTY })
    if (!gl.getLayer(id)) {
      gl.addLayer({
        id, type: 'fill-extrusion', source: id,
        paint: { 'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': 0, 'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true },
      })
    } else gl.moveLayer(id)
  }
}

/** Raise (feature given) or lower (null) the hovered or selected area. */
export function lift(gl: GlMap, kind: Kind, feature: LiftFeature | null, color: string | null, reduceMotion: boolean) {
  ensureLiftLayers(gl)
  const s = stateOf(gl)[kind]
  const src = gl.getSource(LAYER[kind])
  if (!src) return
  const setT = (t: number) => {
    s.t = t
    gl.setPaintProperty(LAYER[kind], 'fill-extrusion-height', heightExpr(gl, t))
  }
  const animate = (to: number, done?: () => void) => {
    cancelAnimationFrame(s.raf)
    if (reduceMotion) { setT(to); done?.(); return }
    const from = s.t
    const start = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / DURATION)
      const e = 1 - (1 - p) ** 3
      setT(from + (to - from) * e)
      if (p < 1) s.raf = requestAnimationFrame(step)
      else done?.()
    }
    s.raf = requestAnimationFrame(step)
  }

  if (feature) {
    if (s.id !== feature.id || s.color !== color) {
      if (s.id !== feature.id) setT(0)
      src.setData({ type: 'FeatureCollection', features: [{ type: 'Feature', id: feature.id, geometry: feature.geometry, properties: { color: color ? lighten(color, 0.22) : null } }] })
      s.id = feature.id
      s.color = color
    }
    animate(1)
  } else if (s.id) {
    animate(0, () => {
      src.setData(EMPTY)
      s.id = null
      s.color = null
    })
  }
}

// ---------------------------------------------------------------- colour helpers
const hex = (c: string): [number, number, number] => {
  const h = c.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}
/** Mix a '#hex' or 'rgb(…)' colour toward white by amount k (0–1), so the raised top stands out. */
function lighten(c: string, k: number): string {
  const rgb = c.startsWith('#') ? hex(c) : (c.match(/\d+/g) ?? ['0', '0', '0']).slice(0, 3).map(Number)
  return `rgb(${rgb.map((v) => Math.round(v + (255 - v) * k)).join(',')})`
}

/** Colour at position t (0–1) on a Plotly-style [[stop, '#hex'], …] scale. */
export function scaleColor(scale: [number, string][], t: number): string {
  const x = Math.max(0, Math.min(1, t))
  for (let i = 1; i < scale.length; i++) {
    const [s1, c1] = scale[i]
    const [s0, c0] = scale[i - 1]
    if (x <= s1) {
      const f = s1 === s0 ? 0 : (x - s0) / (s1 - s0)
      const a = hex(c0), b = hex(c1)
      return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f)).join(',')})`
    }
  }
  return scale[scale.length - 1][1]
}
