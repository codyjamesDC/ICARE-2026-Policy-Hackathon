import { useEffect, useRef } from 'react'
import Plotly from 'plotly.js/dist/plotly.min.js'
import { themeLayout } from './theme'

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
}

// Deterministic React wrapper around Plotly.react + ResizeObserver. Applies the active theme.
export default function Plot({ data, layout, config, onClick, onHover, onReady, className, ariaLabel, themed = true }: Props) {
  const ref = useRef<HTMLDivElement | null>(null)
  const clickRef = useRef(onClick)
  const hoverRef = useRef(onHover)
  const readyRef = useRef(onReady)
  const attachedRef = useRef(false)
  // Last arguments given to Plotly, so a container resize can redraw at the chart's own fixed height.
  const last = useRef<{ data: unknown[]; layout: Record<string, unknown>; config: Record<string, unknown> } | null>(null)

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
    const l: Record<string, unknown> = {
      autosize: true,
      ...(!isMap && !reduce ? { transition: { duration: 500, easing: 'cubic-in-out' } } : {}),
      ...layout,
    }

    // Plotly's own "responsive" resize drops a fixed layout height (the chart collapses to 0 px), so it is off;
    // the ResizeObserver below handles resizes instead.
    const finalLayout = themed ? themeLayout(l) : l
    const finalConfig = { responsive: false, displaylogo: false, displayModeBar: false, ...config }
    last.current = { data, layout: finalLayout, config: finalConfig }

    let active = true
    Promise.resolve(Plotly.react(el, data, finalLayout, finalConfig)).then(() => {
      if (!active) return
      if (!attachedRef.current) {
        const plotEl = el as HTMLDivElement & { on?: (ev: string, cb: (e: { points?: unknown[] }) => void) => void }
        if (plotEl.on) {
          attachedRef.current = true
          const first = (e: { points?: unknown[] }) => (e.points?.[0] ?? {}) as Point
          plotEl.on('plotly_click', (e) => clickRef.current?.(first(e)))
          plotEl.on('plotly_hover', (e) => hoverRef.current?.(first(e)))
          plotEl.on('plotly_unhover', () => hoverRef.current?.(null))
        }
      }
      readyRef.current?.(el)
    })

    return () => {
      active = false
    }
  }, [data, layout, config, themed])

  // Watch the container width, not the chart itself. Plotly changes the chart's
  // own dimensions during a resize, which can otherwise trigger a resize loop.
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const container = el.parentElement
    if (!container) return
    let raf = 0
    let lastWidth = -1
    const ro = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width)
      if (width === lastWidth) return
      lastWidth = width
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        if (!(el as unknown as { _fullLayout?: unknown })._fullLayout || !last.current) return
        const a = last.current
        if (a.layout.height != null) {
          // Fixed-height chart: redraw with the same arguments; Plotly refits the width to the container.
          Plotly.react(el, a.data, { ...a.layout }, a.config)
          return
        }
        Plotly.Plots.resize(el)
      })
    })
    ro.observe(container)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    return () => {
      attachedRef.current = false
      if (el) Plotly.purge(el)
    }
  }, [])

  return <div ref={ref} className={className} role="img" aria-label={ariaLabel} />
}
