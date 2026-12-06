import { useEffect, useState } from 'react'

export function useDebounced<T>(value: T, ms = 350): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return v
}

export type Async<T> = { data: T | null; error: string | null; loading: boolean }

// Fetches whenever `key` changes; keeps the last data while reloading.
// `loading` is derived (the stored result belongs to an older key), so no
// state is set synchronously inside the effect.
export function useAsync<T>(fn: () => Promise<T>, key: string): Async<T> {
  const [state, setState] = useState<{ key: string | null; data: T | null; error: string | null }>({ key: null, data: null, error: null })
  useEffect(() => {
    let alive = true
    fn()
      .then((data) => alive && setState({ key, data, error: null }))
      .catch((e: unknown) => alive && setState((s) => ({ key, data: s.data, error: String((e as Error).message ?? e) })))
    return () => {
      alive = false
    }
    // fn is recreated each render; `key` captures everything it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { data: state.data, error: state.key === key ? state.error : null, loading: state.key !== key }
}

const reduceMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Animates a number from its previous value to `target` (ease-out). Returns null until a target exists.
export function useCountUp(target: number | null, ms = 900): number | null {
  const [value, setValue] = useState<number | null>(null)
  const [from, setFrom] = useState<number | null>(null)
  useEffect(() => {
    if (target === null || Number.isNaN(target)) return
    if (reduceMotion()) {
      const id = requestAnimationFrame(() => setValue(target))
      return () => cancelAnimationFrame(id)
    }
    const start = performance.now()
    const base = from ?? 0
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      const eased = 1 - Math.pow(1 - t, 3)
      setValue(base + (target - base) * eased)
      if (t < 1) raf = requestAnimationFrame(tick)
      else setFrom(target)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // `from` is only read at the start of each animation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, ms])
  return value
}
