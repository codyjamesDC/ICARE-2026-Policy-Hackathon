// One place for every color that JavaScript needs (charts and maps). CSS colors live in App.css.
import { GROUP_COLORS } from './format'

export type ThemeMode = 'light' | 'dark'

const LIGHT = {
  bg: '#f5f7fa', panel: '#ffffff', line: '#cbd5df', text: '#243241', muted: '#586a7b', accent: '#235da9', warn: '#b83e35',
  grid: '#e4e9ef',
  mapBg: '#f8fafc', mapLand: '#f8fafc', mapOutline: '#73869b', mapEdge: '#d5dde5', mapRegionLine: '#aebcca',
  missing: '#d9e0e8', dim: '#dce4eb', notCrowded: '#c5d0da', crowded: '#b56b21',
  legendBg: 'rgba(255,255,255,0.94)',
  peerDot: '#475569',
  shadeMix: '#ffffff', wallMix: '#1f3145',
}

const DARK: typeof LIGHT = {
  bg: '#0f161d', panel: '#17212b', line: '#3a4a5a', text: '#e6edf3', muted: '#a9b8c7', accent: '#6fa8ee', warn: '#f0857c',
  grid: '#2a3845',
  mapBg: '#121b23', mapLand: '#1f2b37', mapOutline: '#8296aa', mapEdge: '#0f161d', mapRegionLine: '#5b6f83',
  // "Not available" and faded shapes stay a quiet gray that is distinct from every data color.
  missing: '#46535f', dim: '#2c3a47', notCrowded: '#435568', crowded: '#d9913f',
  legendBg: 'rgba(23,33,43,0.94)',
  peerDot: '#8fa2b6',
  shadeMix: '#0f161d', wallMix: '#05090d',
}

// Action groups keep the same hue in both themes; dark uses brighter steps so they read on dark panels.
const GROUPS: Record<ThemeMode, Record<string, string>> = {
  light: { ...GROUP_COLORS },
  dark: {
    'Priority review': '#e5695f',
    'Technical assistance': '#d68f3f',
    'National support candidate': '#6c9eea',
    'Reporting fix': '#35b0a1',
    'Insufficient data': '#b9c4cf',
    'No major flag': '#7a8da3',
  },
}

/** The active palette. Updated in place by `applyTheme`, so read it while rendering, not at module load. */
export const C = { ...LIGHT }

const STORAGE_KEY = 'edu-moneytor-theme'

export function applyTheme(mode: ThemeMode): void {
  Object.assign(C, mode === 'dark' ? DARK : LIGHT)
  Object.assign(GROUP_COLORS, GROUPS[mode])
  document.documentElement.dataset.theme = mode
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', C.bg)
}

/** The saved choice if there is one, otherwise the device setting. */
export function initialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch { /* storage can be blocked; fall back to the device setting */ }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function saveTheme(mode: ThemeMode): void {
  try { localStorage.setItem(STORAGE_KEY, mode) } catch { /* the choice just lasts for this visit */ }
}

type L = Record<string, unknown>

function mergeAxis(a: unknown): L {
  const ax = (a ?? {}) as L
  const axis = { gridcolor: C.grid, zerolinecolor: C.line, linecolor: C.line, tickfont: { color: C.muted }, title: { font: { color: C.muted } } }
  return { ...axis, ...ax, title: { ...axis.title, ...((ax.title as L) ?? {}) } }
}

// Apply the active theme to a Plotly layout (keeps chart-specific settings).
export function themeLayout(layout: L): L {
  return {
    paper_bgcolor: 'rgba(0,0,0,0)',
    plot_bgcolor: 'rgba(0,0,0,0)',
    font: { family: 'Source Sans 3, Segoe UI, system-ui, sans-serif', color: C.muted, size: 12 },
    hoverlabel: { bgcolor: C.panel, bordercolor: C.line, font: { color: C.text } },
    legend: { font: { color: C.muted, size: 11 }, bgcolor: 'rgba(0,0,0,0)' },
    ...layout,
    xaxis: mergeAxis(layout.xaxis),
    yaxis: mergeAxis(layout.yaxis),
  }
}

// Data scales are the same in both themes so a color always means the same value (warm = more concern).
export const SCALE = {
  warm: [[0, '#e7f0f5'], [0.35, '#a9c4d0'], [0.68, '#e5a55b'], [1, '#b83e35']] as [number, string][],
  cool: [[0, '#edf5f3'], [0.5, '#84b9b2'], [1, '#167b70']] as [number, string][],
  purple: [[0, '#f0eef8'], [0.5, '#b0a9d4'], [1, '#5e4f9c']] as [number, string][],
  diverge: [[0, '#235da9'], [0.5, '#f0f3f7'], [1, '#b83e35']] as [number, string][],
}

// Blank basemap for the MapLibre-based Plotly map (no internet tiles needed).
export function mapStyle() {
  return { version: 8, sources: {}, layers: [{ id: 'background', type: 'background', paint: { 'background-color': C.mapBg } }] }
}
