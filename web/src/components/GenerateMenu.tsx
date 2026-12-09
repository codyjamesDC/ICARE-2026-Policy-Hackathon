import { useRef } from 'react'

type Props = { onCSV: () => void; onPDF: () => void; regionName: string | null }

/** One button for both downloads. */
export default function GenerateMenu({ onCSV, onPDF, regionName }: Props) {
  const menu = useRef<HTMLDetailsElement>(null)
  const run = (action: () => void) => () => {
    if (menu.current) menu.current.open = false
    action()
  }
  return (
    <details ref={menu} className="generate"
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) e.currentTarget.open = false }}
      onKeyDown={(e) => { if (e.key === 'Escape') e.currentTarget.open = false }}>
      <summary className="btn primary sm">Generate ▾</summary>
      <div className="generate-options">
        <button type="button" onClick={run(onCSV)}>
          <b>CSV</b><span>Spreadsheet of the LGUs matching your filters</span>
        </button>
        <button type="button" onClick={run(onPDF)} disabled={!regionName}>
          <b>PDF</b><span>{regionName ? `Summary report for ${regionName}` : 'Choose a region first'}</span>
        </button>
      </div>
    </details>
  )
}
