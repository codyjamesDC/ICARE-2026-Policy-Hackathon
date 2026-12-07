// Shared light theme for Plotly charts so every chart matches the page.
export const C = {
  bg: '#f5f7fa',
  panel: '#ffffff',
  line: '#cbd5df',
  text: '#243241',
  muted: '#586a7b',
  accent: '#235da9',
  warn: '#b83e35',
}

const FONT = { family: 'Source Sans 3, Segoe UI, system-ui, sans-serif', color: C.muted, size: 12 }
const AXIS = { gridcolor: '#e4e9ef', zerolinecolor: C.line, linecolor: C.line, tickfont: { color: C.muted }, title: { font: { color: C.muted } } }

type L = Record<string, unknown>

function mergeAxis(a: unknown): L {
  const ax = (a ?? {}) as L
  return { ...AXIS, ...ax, title: { ...(AXIS.title as L), ...((ax.title as L) ?? {}) } }
}

// Apply the light theme to a Plotly layout (keeps chart-specific settings).
export function light(layout: L): L {
  return {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: FONT,
    hoverlabel: { bgcolor: C.panel, bordercolor: C.line, font: { color: C.text } },
    legend: { font: { color: C.muted, size: 11 }, bgcolor: 'rgba(0,0,0,0)' },
    ...layout,
    xaxis: mergeAxis(layout.xaxis),
    yaxis: mergeAxis(layout.yaxis),
  }
}

// Colour scales tuned for light backgrounds (warm = more concern).
export const SCALE = {
  warm: [[0, '#e7f0f5'], [0.35, '#a9c4d0'], [0.68, '#e5a55b'], [1, '#b83e35']] as [number, string][],
  cool: [[0, '#edf5f3'], [0.5, '#84b9b2'], [1, '#167b70']] as [number, string][],
  purple: [[0, '#f0eef8'], [0.5, '#b0a9d4'], [1, '#5e4f9c']] as [number, string][],
  diverge: [[0, '#235da9'], [0.5, '#f0f3f7'], [1, '#b83e35']] as [number, string][],
}

// Blank light basemap for the MapLibre-based Plotly map (no internet tiles needed).
export const LIGHT_MAP_STYLE = {
  version: 8,
  sources: {},
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f8fafc' } }],
}
