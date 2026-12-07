// Shared dark-slate theme for Plotly charts so every chart matches the page.
export const C = {
  bg: '#0b0f14',
  panel: '#131922',
  line: '#263142',
  text: '#edf1f5',
  muted: '#9aa7b8',
  accent: '#4a88e5',
  warn: '#e05347',
}

const FONT = { family: 'Source Sans 3, Segoe UI, system-ui, sans-serif', color: C.muted, size: 12 }
const AXIS = { gridcolor: '#1b2432', zerolinecolor: '#263142', linecolor: '#263142', tickfont: { color: C.muted }, title: { font: { color: C.muted } } }

type L = Record<string, unknown>

function mergeAxis(a: unknown): L {
  const ax = (a ?? {}) as L
  return { ...AXIS, ...ax, title: { ...(AXIS.title as L), ...((ax.title as L) ?? {}) } }
}

// Apply the dark-slate theme to a Plotly layout (keeps chart-specific settings).
export function dark(layout: L): L {
  return {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: FONT,
    hoverlabel: { bgcolor: '#18202b', bordercolor: '#2f3d52', font: { color: C.text } },
    legend: { font: { color: C.muted, size: 11 }, bgcolor: 'rgba(0,0,0,0)' },
    ...layout,
    xaxis: mergeAxis(layout.xaxis),
    yaxis: mergeAxis(layout.yaxis),
  }
}

// Colour scales tuned for archival dark-slate contrast (bright = more concern).
export const SCALE = {
  warm: [[0, '#1e2c3d'], [0.35, '#3b647d'], [0.68, '#d9923b'], [1, '#e05347']] as [number, string][],
  cool: [[0, '#1d2a36'], [0.5, '#33747d'], [1, '#79c6be']] as [number, string][],
  purple: [[0, '#1d2536'], [0.5, '#4b72b8'], [1, '#98b8f5']] as [number, string][],
  diverge: [[0, '#4a88e5'], [0.5, '#18202b'], [1, '#e05347']] as [number, string][],
}

// Blank dark-slate basemap for the MapLibre-based Plotly map (no internet tiles needed).
export const DARK_MAP_STYLE = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#0b1017' } }],
}
