import { useEffect, useRef } from 'react'
import Plotly from 'plotly.js/dist/plotly.min.js'
import { dark } from './theme'
import { glOf } from './mapLift'

type Point = { location?: string; customdata?: unknown; x?: unknown; y?: unknown }

type Props = {
  data: unknown[]
  layout: Record<string, unknown>
  config?: Record<string, unknown>
  onClick?: (point: Point) => void
  /** Called with the hovered point, or null when the pointer leaves. */
  onHover?: (point: Point | null) => void
  /** Called with the chart element after every render has finished. */
  onReady?: (el: HTMLDivElement) => void
  className?: string
  ariaLabel: string
  themed?: boolean
  /** Map only: when this key changes, fly smoothly to the new layout.map center/zoom/pitch instead of jumping. */
  flyKey?: string
  /** Map only: when this key changes, cross-fade the map colours. */
  fadeKey?: string
}

type MapLayout = { center?: { lon: number; lat: number }; zoom?: number; pitch?: number }
const FLY_MS = 1300

type FullMap = { center?: unknown; zoom?: number; pitch?: number; _input?: Record<string, unknown> }
// Programmatic camera moves (flyTo) don't update Plotly's stored layout, so a later relayout (e.g. a resize)
// would snap back. Copy the live camera into the layout first, as Plotly does for mouse moves.
const synced = new WeakSet<object>()
function syncCamera(el: HTMLDivElement) {
  const gl = glOf(el)
  const m = (el as unknown as { _fullLayout?: { map?: FullMap } })._fullLayout?.map
  if (!gl || !m) return
  const c = gl.getCenter()
  const v = { center: { lon: c.lng, lat: c.lat }, zoom: gl.getZoom(), pitch: gl.getPitch() }
  Object.assign(m, v)
  if (m._input) Object.assign(m._input, v)
}

// Minimal React wrapper around Plotly.react (no extra dependency). Applies the dark theme.
export default function Plot({ data, layout, config, onClick, onHover, onReady, className, ariaLabel, themed = true, flyKey, fadeKey }: Props) {
  const ref = useRef<HTMLDivElement | null>(null)
  const clickRef = useRef(onClick)
  const hoverRef = useRef(onHover)
  const readyRef = useRef(onReady)
  const lastFly = useRef<string | undefined>(undefined)
  const lastFade = useRef<string | undefined>(undefined)
  const flight = useRef<{ to: MapLayout; end: number } | null>(null)
  // Last arguments given to Plotly, so a container resize can redraw at the chart's own fixed height.
  const last = useRef<{ data: unknown[]; layout: Record<string, unknown>; config: Record<string, unknown> } | null>(null)

  // Start (or continue, after a re-render or resize) the camera flight to its target.
  const resumeFlight = (el: HTMLDivElement) => {
    const f = flight.current
    const gl = glOf(el)
    if (!f || !gl || !f.to.center) return
    if (!f.end) f.end = performance.now() + FLY_MS
    if (performance.now() >= f.end) { flight.current = null; return }
    const left = Math.max(350, f.end - performance.now())
    gl.stop()
    gl.flyTo({ center: [f.to.center.lon, f.to.center.lat], zoom: f.to.zoom, pitch: f.to.pitch ?? 0, duration: left, curve: 1.3, essential: true })
  }
  useEffect(() => {
    clickRef.current = onClick
    hoverRef.current = onHover
    readyRef.current = onReady
  }, [onClick, onHover, onReady])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const isMap = 'map' in layout
    // Smoothly animate bar/line charts when their data changes (not the map).
    let l: Record<string, unknown> = { autosize: true, ...(!isMap && !reduce ? { transition: { duration: 500, easing: 'cubic-in-out' } } : {}), ...layout }

    // Map motion: start from where the camera is now (or slightly zoomed out and flat on first load), then
    // fly to the target. Plotly resets the camera on every re-render, so while a flight is running each
    // re-render holds the current camera and the flight resumes for the time that is left.
    if (isMap && !reduce) {
      const m = layout.map as MapLayout
      const gl = glOf(el)
      if (flyKey !== undefined && flyKey !== lastFly.current && m.center && m.zoom !== undefined) {
        flight.current = { to: m, end: 0 } // clock starts when the flight starts
        if (!gl) l = { ...l, map: { ...m, zoom: m.zoom - 0.9, pitch: 0 } }
      }
      if (flight.current && flight.current.end && performance.now() >= flight.current.end) flight.current = null
      if (flight.current && gl) {
        const c = gl.getCenter()
        l = { ...l, map: { ...m, center: { lon: c.lng, lat: c.lat }, zoom: gl.getZoom(), pitch: gl.getPitch() } }
      }
      if (gl && fadeKey !== lastFade.current && lastFade.current !== undefined) {
        el.querySelector('canvas')?.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 550, easing: 'ease-out' })
      }
    } else {
      flight.current = null
    }
    lastFly.current = flyKey
    lastFade.current = fadeKey

    // Plotly's own "responsive" resize drops a fixed layout height (the chart collapses to 0 px), so it is off;
    // the ResizeObserver below handles resizes instead.
    const finalLayout = themed ? dark(l) : l
    const finalConfig = { responsive: false, displaylogo: false, displayModeBar: false, ...config }
    last.current = { data, layout: finalLayout, config: finalConfig }
    Promise.resolve(Plotly.react(el, data, finalLayout, finalConfig)).then(() => {
      readyRef.current?.(el)
      // Keep Plotly's stored camera equal to the real one once a move ends (so resizes don't snap back).
      const gl = glOf(el)
      if (gl && !synced.has(gl)) {
        synced.add(gl)
        gl.on('moveend', () => {
          const f = flight.current
          if (f && (!f.end || performance.now() < f.end - 30)) return // flight not started or still running
          flight.current = null
          syncCamera(el)
        })
      }
      resumeFlight(el)
    })
  }, [data, layout, config, themed, flyKey, fadeKey])

  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { on?: (ev: string, cb: (e: { points?: unknown[] }) => void) => void }) | null
    if (!el) return
    const attach = () => {
      if (!el.on) return false
      const first = (e: { points?: unknown[] }) => (e.points?.[0] ?? {}) as Point
      el.on('plotly_click', (e) => clickRef.current?.(first(e)))
      el.on('plotly_hover', (e) => hoverRef.current?.(first(e)))
      el.on('plotly_unhover', () => hoverRef.current?.(null))
      return true
    }
    if (!attach()) {
      const id = setInterval(() => attach() && clearInterval(id), 100)
      return () => clearInterval(id)
    }
  }, [])

  // Resize the chart when its container changes size (not only on window resize), e.g. when a card grows.
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    let raf = 0
    let lastSize = ''
    const ro = new ResizeObserver(([entry]) => {
      const size = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`
      if (size === lastSize) return
      lastSize = size
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (!(el as unknown as { _fullLayout?: unknown })._fullLayout || !last.current) return
        const a = last.current
        if (a.layout.height != null) {
          // Fixed-height chart: redraw with the same arguments; Plotly refits the width to the container.
          Plotly.react(el, a.data, { ...a.layout }, a.config)
          return
        }
        // Map (height comes from the container): keep the camera, resize, and resume any flight.
        const flying = !!flight.current
        if (!flying) syncCamera(el)
        Promise.resolve(Plotly.Plots.resize(el)).then(() => { if (flying) resumeFlight(el) })
      })
    })
    ro.observe(el)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])

  useEffect(() => {
    const el = ref.current
    return () => {
      if (el) Plotly.purge(el)
    }
  }, [])

  return <div ref={ref} className={className} role="img" aria-label={ariaLabel} />
}
