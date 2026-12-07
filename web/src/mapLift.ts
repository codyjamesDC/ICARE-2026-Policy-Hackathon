// Colour helper for interpolating Plotly-style [[stop, '#hex'], ...] scales.

const hex = (c: string): [number, number, number] => {
  const h = c.replace('#', '')
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
}

/** Colour at position t (0–1) on a Plotly-style [[stop, '#hex'], …] scale. */
export function scaleColor(scale: [number, string][], t: number): string {
  const x = Math.max(0, Math.min(1, t))
  for (let i = 1; i < scale.length; i++) {
    const [s1, c1] = scale[i]
    const [s0, c0] = scale[i - 1]
    if (x <= s1) {
      const f = s1 === s0 ? 0 : (x - s0) / (s1 - s0)
      const a = hex(c0)
      const b = hex(c1)
      return `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * f)).join(',')})`
    }
  }
  return scale[scale.length - 1][1]
}
