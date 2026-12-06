import { useEffect, useRef } from 'react'
import Plotly from 'plotly.js/dist/plotly.min.js'

type Props = {
  data: unknown[]
  layout: Record<string, unknown>
  config?: Record<string, unknown>
  onClick?: (point: { location?: string; customdata?: unknown; x?: unknown; y?: unknown }) => void
  className?: string
  ariaLabel: string
}

// Minimal React wrapper around Plotly.react (no extra dependency).
export default function Plot({ data, layout, config, onClick, className, ariaLabel }: Props) {
  const ref = useRef<HTMLDivElement | null>(null)
  const clickRef = useRef(onClick)
  useEffect(() => {
    clickRef.current = onClick
  }, [onClick])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    Plotly.react(el, data, { autosize: true, ...layout }, { responsive: true, displaylogo: false, ...config })
  }, [data, layout, config])

  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { on?: (ev: string, cb: (e: { points: unknown[] }) => void) => void }) | null
    if (!el) return
    // Plotly attaches .on() after the first render.
    const attach = () => {
      if (!el.on) return false
      el.on('plotly_click', (e) => {
        const p = (e.points?.[0] ?? {}) as { location?: string; customdata?: unknown; x?: unknown; y?: unknown }
        clickRef.current?.(p)
      })
      return true
    }
    if (!attach()) {
      const id = setInterval(() => attach() && clearInterval(id), 100)
      return () => clearInterval(id)
    }
  }, [])

  useEffect(() => {
    const el = ref.current
    return () => {
      if (el) Plotly.purge(el)
    }
  }, [])

  return <div ref={ref} className={className} role="img" aria-label={ariaLabel} />
}
