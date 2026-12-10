import type { RegionRow } from '../api'
import { PRESETS, type Preset } from '../experience'
import type { View } from './Shell'
import { ActionGroupsCard, KpiRow, type Group } from './Widgets'

type Props = {
  preset: Preset
  groups: Group[] | null
  robust: number | null
  regions: RegionRow[] | null
  scope: string
  onView: (v: View) => void
  onGroup: (g: string | null) => void
}

const ACTIONS: Record<'ranking' | 'queue', string> = { ranking: 'Find an LGU', queue: 'Review follow-ups' }

// One statement, one primary action, a few figures. Maps and comparisons live in Explore.
export default function Overview({ preset, groups, robust, regions, scope, onView, onGroup }: Props) {
  const primary = PRESETS[preset].start === 'ranking' ? 'ranking' : 'queue'
  const secondary = primary === 'queue' ? 'ranking' : 'queue'
  return (
    <>
      <section className="card start-card">
        <div>
          <h2>Which SEF reports need a closer look?</h2>
          <p className="muted">EDU-MONEYTOR flags Special Education Fund records for review, shows why, and suggests what to check next.</p>
        </div>
        <div className="start-actions">
          <button className="btn primary" onClick={() => onView(primary)}>{ACTIONS[primary]}</button>
          <button className="btn ghost" onClick={() => onView(secondary)}>{ACTIONS[secondary]}</button>
          <button className="btn ghost" onClick={() => onView('explore')}>Explore the map</button>
        </div>
      </section>
      <KpiRow groups={groups} robust={robust} regions={regions} scope={scope} />
      <ActionGroupsCard groups={groups} active={null} onPick={onGroup} hint="Click a group to open its follow-ups" />
    </>
  )
}
