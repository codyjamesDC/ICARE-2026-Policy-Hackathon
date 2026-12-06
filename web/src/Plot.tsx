import { useEffect, useRef } from 'react'
import Plotly from 'plotly.js/dist/plotly.min.js'
import { dark } from './theme'

type Props = {
  data: unknown[]
  layout: Record<string, unknown>
  config?: Record<string, unknown>
  onClick?: (point: { location?: string; customdata?: unknown; x?: unknown; y?: unknown }) => void
  className?: string
  ariaLabel: string
  themed?: boolean
}

// Minimal React wrapper around Plotly.react (no extra dependency). Applies the dark theme.
export default function Plot({ data, layout, config, onClick, className, ariaLabel, themed = true }: Props) {
  const ref = useRef<HTMLDivElement | null>(null)
  const clickRef = useRef(onClick)
  useEffect(() => {
    clickRef.current = onClick
  }, [onClick])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const l = { autosize: true, ...layout }
    Plotly.react(el, data, themed ? dark(l) : l, { responsive: true, displaylogo: false, displayModeBar: false, ...config })
  }, [data, layout, config, themed])

  useEffect(() => {
    const el = ref.current as (HTMLDivElement & { on?: (ev: string, cb: (e: { points: unknown[] }) => void) => void }) | null
    if (!el) return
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
