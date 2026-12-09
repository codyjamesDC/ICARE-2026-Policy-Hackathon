import type { View } from './components/Shell'

export type Preset = 'reviewer' | 'local'
export type DetailLevel = 'simple' | 'advanced'

export const PRESETS: Record<Preset, { label: string; start: View; intro: string; followUp: string }> = {
  reviewer: {
    label: 'National / regional reviewer',
    start: 'queue',
    intro: 'Prioritize SEF reports for follow-up. Use Advanced to explore the map and inspect the evidence.',
    followUp: 'Use this prompt to prioritize a records request with the responsible office.',
  },
  local: {
    label: 'Local School Board / LGU',
    start: 'ranking',
    intro: 'Find an LGU, review its reported SEF pattern, and compare it with similar LGUs.',
    followUp: 'Check local SEF reports and supporting records with the LGU and Local School Board.',
  },
}
