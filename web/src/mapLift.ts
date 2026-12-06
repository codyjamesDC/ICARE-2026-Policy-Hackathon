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
  on(ev: string, cb: () => void): void
}

export const glOf = (el: HTMLElement) =>
  (el as unknown as { _fullLayout?: { map?: { _subplot?: { map?: GlMap } } } })._fullLayout?.map?._subplot?.map

export type LiftFeature = { id: string; geometry: unknown }
type Kind = 'hover' | 'sel'
type SlotName = 'sel' | 'hoverA' | 'hoverB'

// Two hover slots so the area you leave sinks smoothly while the next one rises.
const LAYER: Record<SlotName, string> = { sel: 'lift-sel', hoverA: 'lift-hover-a', hoverB: 'lift-hover-b' }
const EMPTY = { type: 'FeatureCollection', features: [] }
const LIFT_PX = 18
const FULL_MS = 320 // time for a full rise or fall; partial moves take proportionally less (constant speed)

type Slot = { id: string | null; color: string | null; t: number; target: number; raf: number }
type State = { slots: Record<SlotName, Slot>; hover: 'hoverA' | 'hoverB' }
const states = new WeakMap<GlMap, State>()
const slot = (): Slot => ({ id: null, color: null, t: 0, target: 0, raf: 0 })
const stateOf = (gl: GlMap) => {
  let s = states.get(gl)
  if (!s) {
    s = { slots: { sel: slot(), hoverA: slot(), hoverB: slot() }, hover: 'hoverA' }
    states.set(gl, s)
  }
  return s
}

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2) // ease-in-out cubic

// Height in metres that shows as LIFT_PX on screen, as a zoom expression (constant on-screen size).
function heightExpr(gl: GlMap, t: number) {
  const m0 = LIFT_PX * 156543 * Math.cos((gl.getCenter().lat * Math.PI) / 180)
  const stops: number[] = []
  for (let z = 0; z <= 22; z++) stops.push(z, t * (m0 / 2 ** z))
  return ['interpolate', ['linear'], ['zoom'], ...stops]
}

/** Create the lift layers if needed and keep them above Plotly's layers. Safe to call after every re-render. */
export function ensureLiftLayers(gl: GlMap) {
  for (const name of ['sel', 'hoverA', 'hoverB'] as SlotName[]) {
    const id = LAYER[name]
    if (!gl.getSource(id)) gl.addSource(id, { type: 'geojson', data: EMPTY })
    if (!gl.getLayer(id)) {
      gl.addLayer({
        id, type: 'fill-extrusion', source: id,
        paint: {
          'fill-extrusion-color': ['get', 'color'], 'fill-extrusion-height': 0, 'fill-extrusion-base': 0,
          'fill-extrusion-opacity': 0.96, 'fill-extrusion-vertical-gradient': true,
          // We animate the height ourselves; turn off MapLibre's own 300 ms transition so the two don't fight.
          'fill-extrusion-height-transition': { duration: 0, delay: 0 },
          'fill-extrusion-color-transition': { duration: 0, delay: 0 },
        },
      })
    } else gl.moveLayer(id)
  }
}

function setData(gl: GlMap, name: SlotName, s: Slot, f: LiftFeature | null, color: string | null) {
  gl.getSource(LAYER[name])?.setData(f
    ? { type: 'FeatureCollection', features: [{ type: 'Feature', id: f.id, geometry: f.geometry, properties: { color: color ? lighten(color, 0.22) : null } }] }
    : EMPTY)
  s.id = f ? f.id : null
  s.color = f ? color : null
}

function animate(gl: GlMap, name: SlotName, s: Slot, to: number, reduceMotion: boolean) {
  if (s.target === to && (s.raf || s.t === to)) return // already heading there: don't restart
  s.target = to
  cancelAnimationFrame(s.raf)
  s.raf = 0
  const set = (t: number) => {
    s.t = t
    gl.setPaintProperty(LAYER[name], 'fill-extrusion-height', heightExpr(gl, t))
  }
  const finish = () => {
    s.raf = 0
    if (to === 0 && s.target === 0) setData(gl, name, s, null, null)
  }
  const from = s.t
  const ms = FULL_MS * Math.abs(to - from)
  if (reduceMotion || ms < 16) { set(to); finish(); return }
  const start = performance.now()
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / ms)
    set(from + (to - from) * ease(p))
    if (p < 1) s.raf = requestAnimationFrame(step)
    else finish()
  }
  s.raf = requestAnimationFrame(step)
}

/** Raise (feature given) or lower (null) the hovered or selected area. */
export function lift(gl: GlMap, kind: Kind, feature: LiftFeature | null, color: string | null, reduceMotion: boolean) {
  ensureLiftLayers(gl)
  const st = stateOf(gl)

  if (kind === 'sel') {
    const s = st.slots.sel
    if (feature) {
      if (s.id !== feature.id || s.color !== color) {
        if (s.id !== feature.id) { s.t = 0; s.target = 0 }
        setData(gl, 'sel', s, feature, color)
      }
      animate(gl, 'sel', s, 1, reduceMotion)
    } else if (s.id) animate(gl, 'sel', s, 0, reduceMotion)
    return
  }

  const cur = st.hover
  const other = cur === 'hoverA' ? 'hoverB' : 'hoverA'
  const a = st.slots[cur]
  if (!feature) { if (a.id) animate(gl, cur, a, 0, reduceMotion); return }
  if (a.id === feature.id) { animate(gl, cur, a, 1, reduceMotion); return }
  // New area: the current one sinks; the other slot takes the new area (or re-rises if it is the same one).
  if (a.id) animate(gl, cur, a, 0, reduceMotion)
  const b = st.slots[other]
  if (b.id !== feature.id) {
    cancelAnimationFrame(b.raf)
    b.raf = 0; b.t = 0; b.target = 0
    gl.setPaintProperty(LAYER[other], 'fill-extrusion-height', heightExpr(gl, 0))
    setData(gl, other, b, feature, color)
  }
  st.hover = other
  animate(gl, other, b, 1, reduceMotion)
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
