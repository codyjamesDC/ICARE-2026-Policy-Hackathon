// Shared dark theme for Plotly charts so every chart matches the page.
export const C = {
  bg: '#0b1016',
  panel: '#121a23',
  line: '#223040',
  text: '#e6edf3',
  muted: '#8b98a5',
  accent: '#2dd4bf',
  warn: '#ff6b5e',
}

const FONT = { family: 'Inter, ui-sans-serif, system-ui, -apple-system, Segoe UI, sans-serif', color: C.muted, size: 12 }
const AXIS = { gridcolor: '#1c2733', zerolinecolor: '#2a3846', linecolor: '#2a3846', tickfont: { color: C.muted }, title: { font: { color: C.muted } } }

type L = Record<string, unknown>

function mergeAxis(a: unknown): L {
  const ax = (a ?? {}) as L
  return { ...AXIS, ...ax, title: { ...(AXIS.title as L), ...((ax.title as L) ?? {}) } }
}

// Apply the dark theme to a Plotly layout (keeps chart-specific settings).
export function dark(layout: L): L {
  return {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: FONT,
    hoverlabel: { bgcolor: '#1b2633', bordercolor: '#2f4052', font: { color: C.text } },
    legend: { font: { color: C.muted, size: 11 }, bgcolor: 'rgba(0,0,0,0)' },
    ...layout,
    xaxis: mergeAxis(layout.xaxis),
    yaxis: mergeAxis(layout.yaxis),
  }
}

// Colour scales chosen to read well on a dark background (bright = more concern).
export const SCALE = {
  warm: [[0, '#1d3446'], [0.35, '#2f6f7e'], [0.65, '#f2a541'], [1, '#ff5a4f']] as [number, string][],
  cool: [[0, '#1d2c3a'], [0.5, '#2a7f8f'], [1, '#7ee0d2']] as [number, string][],
  purple: [[0, '#1f2540'], [0.5, '#6d5fd3'], [1, '#c4b5fd']] as [number, string][],
  diverge: [[0, '#4ea8de'], [0.5, '#273443'], [1, '#ff5a4f']] as [number, string][],
}

// Blank dark basemap for the MapLibre-based Plotly map (no internet tiles needed).
export const DARK_MAP_STYLE = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#0e151d' } }],
}
