import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { api, settingFromDefaults, type GeoJSON, type Meta, type Setting } from './api'
import { LGU_COLUMNS } from './columns'
import MapView from './components/MapView'
import { ActionQueue, LguTable, MethodNote, Overview, RegionPanel, RegionsCompare, SettingsDrawer } from './components/Panels'
import PlaceProfile from './components/PlaceProfile'
import { TYPE_LABELS, download, pct, toCSV } from './format'
import { useAsync, useDebounced } from './hooks'

const PAGE = 25

// Map layers grouped so the dropdown reads as plain questions.
const LGU_LAYER_GROUPS: { label: string; layers: [string, string][] }[] = [
  { label: 'Overview', layers: [['action_group', 'Action group'], ['risk', 'Risk score']] },
  { label: 'Spending', layers: [['pooled_ratio', 'Share of collections spent'], ['pct_low_years', 'Share of low years'], ['gap_php', 'Collection–spending gap (₱)']] },
  { label: 'Traceability', layers: [['untraceable', 'Share of spending untraceable']] },
  { label: 'Need', layers: [['need_gap', 'Need gap'], ['crowding_alert', 'Crowded schools']] },
]
const REGION_LAYER_GROUPS: { label: string; layers: [string, string][] }[] = [
  { label: 'Overview', layers: [['median_risk', 'Median risk score'], ['pct_chronic', 'LGUs with chronic low spending']] },
  { label: 'Gaps', layers: [['pooled_ratio', 'Share of collections spent'], ['untraceable', 'Share of spending untraceable'], ['gap_php', 'Collection–spending gap (₱)'], ['need_gap', 'Regional need gap']] },
  { label: 'Context', layers: [['literacy', 'Functional literacy (2024)'], ['poverty', 'Poverty (2023)'], ['learners_per_school', 'Learners per school'], ['gaa_per_learner', 'DepEd GAA per learner']] },
]

export default function App() {
  const metaQ = useAsync(api.meta, 'meta')
  if (metaQ.error) return <Fatal msg={metaQ.error} />
  if (!metaQ.data) return <div className="boot"><div className="logo-mark" /> Loading SEF Watch…</div>
  return <Dashboard meta={metaQ.data} />
}

function Fatal({ msg }: { msg: string }) {
  return (
    <div className="boot">
      <h1>SEF Watch</h1>
      <p>Could not reach the API: {msg}</p>
      <p className="muted">Build the outputs (<code>.venv/bin/python -m pipeline.build_sefwatch</code>), then start <code>.venv/bin/uvicorn api.main:app --port 8000</code>.</p>
    </div>
  )
}

function Dashboard({ meta }: { meta: Meta }) {
  const defaults = useMemo(() => settingFromDefaults(meta.defaults), [meta])
  const [rawSetting, setSetting] = useState<Setting>(defaults)
  const setting = useDebounced(rawSetting, 400)
  const sKey = JSON.stringify(setting)

  const [region, setRegion] = useState<string | null>(null)
  const [group, setGroup] = useState<string | null>(null)
  const [lguType, setLguType] = useState('')
  const [q, setQ] = useState('')
  const dq = useDebounced(q, 300)
  const [sort, setSort] = useState('risk_rank')
  const [desc, setDesc] = useState(false)
  const [pageState, setPageState] = useState<{ key: string; page: number }>({ key: '', page: 0 })
  const [placePsgc, setPlacePsgc] = useState<string | null>(null)
  const [mapScope, setMapScope] = useState<'region' | 'lgu'>('region')
  const [regionLayer, setRegionLayer] = useState('median_risk')
  const [lguLayer, setLguLayer] = useState('action_group')
  const [rule, setRule] = useState('high_need_chronic')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)

  const filterKey = JSON.stringify([region, group, lguType, dq, sort, desc, sKey])
  const page = pageState.key === filterKey ? pageState.page : 0
  const setPage = (p: number) => setPageState({ key: filterKey, page: p })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setPlacePsgc(null)
      setSettingsOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Picking a group switches the LGU map to the action-group layer so the highlight is visible.
  const pickGroup = (g: string | null) => {
    setGroup(g)
    if (g) {
      setLguLayer('action_group')
      if (!region) setMapScope('lgu')
    }
  }

  const mapLevel: 'region' | 'lgu' = region || mapScope === 'lgu' ? 'lgu' : 'region'
  const layer = mapLevel === 'region' ? regionLayer : lguLayer

  const geoRegion = useAsync<GeoJSON>(() => api.geo('region'), 'geo-region')
  const geoLgu = useAsync<GeoJSON>(() => api.geo('lgu'), 'geo-lgu')
  const mapQ = useAsync(() => api.map(setting, mapLevel, layer), `map-${sKey}-${mapLevel}-${layer}`)
  const typQ = useAsync(() => api.typology(setting, region), `typ-${sKey}-${region}`)
  const regionsQ = useAsync(() => api.regions(setting), `reg-${sKey}`)
  const regionQ = useAsync(() => (region ? api.region(setting, region) : Promise.resolve(null)), `region-${sKey}-${region}`)
  const filters = {
    level: 'all', region: region ?? undefined, group: group ?? undefined, lgu_type: lguType || undefined,
    q: dq || undefined, sort, desc, limit: PAGE, offset: page * PAGE,
  }
  const riskQ = useAsync(() => api.risk(setting, filters), `risk-${sKey}-${JSON.stringify(filters)}`)
  const actionsQ = useAsync(() => api.actions(setting, { rule, region: region ?? undefined, group: group ?? undefined, limit: 200 }), `act-${sKey}-${rule}-${region}-${group}`)
  // If the chosen rule has no prompts in this scope, switch to the first rule that does.
  const counts = actionsQ.data?.rule_counts
  const ruleOrder = ['high_need_chronic', 'chronic_low_ratio', 'national_support_candidate', 'high_traceability_share', 'robust_risk', 'crowding_alert', 'unusual_year', 'data_verification']
  const firstRule = counts ? ruleOrder.find((r) => counts[r]) : undefined
  if (counts && !counts[rule] && firstRule && firstRule !== rule) setRule(firstRule)
  const placeQ = useAsync(() => (placePsgc ? api.place(setting, placePsgc) : Promise.resolve(null)), `place-${sKey}-${placePsgc}`)

  const ctx = riskQ.data?.context ?? null
  const regionName = region ? meta.regions.find((r) => r.region_code === region)?.region_short ?? region : null
  const busy = riskQ.loading || mapQ.loading || typQ.loading || rawSetting !== setting
  const custom = JSON.stringify(rawSetting) !== JSON.stringify(defaults)

  const onSort = (c: string) => {
    if (c === sort) setDesc(!desc)
    else {
      setSort(c)
      setDesc(['risk', 'S', 'T', 'N', 'V', 'gap_php_total', 'untraceable_share_pooled', 'need_gap', 'low_years'].includes(c))
    }
  }

  const exportCSV = async () => {
    const all = await api.risk(setting, { ...filters, limit: 2000, offset: 0 })
    const cols = [...LGU_COLUMNS.map((c) => c.key as string), 'secondary_tags', 'psgc10', 'sef_per_learner', 'poverty_incidence_pct', 'learners_per_school']
    const c = all.context
    const header = `# SEF Watch export | ${c.disclaimer} | window FY ${c.setting.window.join('-')} | T ${c.setting.T} K ${c.setting.K} | weights ${JSON.stringify(c.setting.weights)} | data ${c.data_version} | rules ${c.rule_version}\n`
    download(`sef-watch-${region ?? 'ph'}-${group ?? 'all'}.csv`, header + toCSV(all.rows as unknown as Record<string, unknown>[], cols))
  }

  const layerGroups = mapLevel === 'region' ? REGION_LAYER_GROUPS : LGU_LAYER_GROUPS
  const mapTitle = mapLevel === 'region' ? 'Philippines by region' : regionName ? `${regionName} · cities & municipalities` : 'All cities & municipalities'

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="logo-mark" aria-hidden />
          <div>
            <h1>SEF Watch</h1>
            <p>Following the School Fund</p>
          </div>
        </div>
        <div className="chips top-chips">
          <span className="chip">FY {ctx?.setting.window[0] ?? '…'}–{ctx?.setting.window[1] ?? '…'}</span>
          <span className="chip">low year &lt; {ctx ? pct(ctx.setting.T) : '…'} · chronic {ctx?.setting.K ?? '…'}/7</span>
          {custom && <span className="chip accent">custom weights</span>}
          {busy && <span className="chip pulse">updating…</span>}
        </div>
        <div className="top-actions">
          <button className="btn ghost" onClick={() => setHelpOpen(!helpOpen)} aria-expanded={helpOpen}>How to read this</button>
          <button className="btn primary" onClick={() => setSettingsOpen(true)}>Adjust settings</button>
        </div>
      </header>

      <section className="hero">
        <h2>Is the school fund being <em>spent</em>, <em>traced</em> to schools, and reaching <em>learners who need it most</em>?</h2>
        <p>
          Local governments collect a 1% Special Education Fund (SEF) tax for public schools. SEF Watch checks every city and municipality on three gaps
          and suggests a follow-up. Start by clicking a region on the map.
        </p>
        {helpOpen && (
          <div className="help">
            <div><b>1. Spending gap</b><span>Collected but not spent in the same year, repeatedly.</span></div>
            <div><b>2. Traceability gap</b><span>Spent, but reported as admin/"others" — we can't see which schools got it.</span></div>
            <div><b>3. Need gap</b><span>Poor, crowded places where little SEF reaches each learner.</span></div>
            <div><b>Action groups</b><span>Each LGU gets one suggested follow-up. These are review prompts, not findings of wrongdoing.</span></div>
          </div>
        )}
      </section>

      <main className="layout">
        <div className="top-row">
          <section className="card map-card">
            <div className="card-head">
              <div>
                <h2>{mapTitle}</h2>
                <p className="muted small">{mapLevel === 'region' ? 'Click a region to zoom in.' : 'Click a city or municipality to open its profile.'}</p>
              </div>
              <div className="controls">
                {!region ? (
                  <div className="seg" role="group" aria-label="Map level">
                    <button className={mapScope === 'region' ? 'on' : ''} onClick={() => setMapScope('region')}>Regions</button>
                    <button className={mapScope === 'lgu' ? 'on' : ''} onClick={() => setMapScope('lgu')}>Cities &amp; municipalities</button>
                  </div>
                ) : <button className="btn ghost sm" onClick={() => setRegion(null)}>← All regions</button>}
                <select value={layer} onChange={(e) => (mapLevel === 'region' ? setRegionLayer(e.target.value) : setLguLayer(e.target.value))} aria-label="Map layer">
                  {layerGroups.map((g) => (
                    <optgroup key={g.label} label={g.label}>
                      {g.layers.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
            </div>
            {mapQ.error && <p className="warn">{mapQ.error}</p>}
            <MapView level={mapLevel} geo={mapLevel === 'region' ? geoRegion.data : geoLgu.data} data={mapQ.data} layer={layer} regionFilter={region}
              selectedPsgc={placePsgc} highlightGroup={group} meta={meta} onRegion={setRegion} onLgu={setPlacePsgc} />
            <p className="source">
              {mapQ.data ? `${mapQ.data.label} · ${mapQ.data.period}. ` : ''}Grey = not available. Province governments have no separate shape (find them in the list).
              Boundaries: faeldon/philippines-json-maps, PSGC 3Q 2026 (MIT).
            </p>
          </section>

          {region && regionQ.data
            ? <RegionPanel r={regionQ.data} onLgu={setPlacePsgc} onClear={() => setRegion(null)} />
            : <Overview groups={typQ.data?.groups ?? null} robust={riskQ.data?.sensitivity.robust_count ?? null} active={group} onPick={pickGroup}
                title={regionName ? `${regionName} at a glance` : 'Philippines at a glance'} />}
        </div>

        <section className="card">
          <div className="card-head">
            <div>
              <h2>Ranked LGUs{group ? ` · ${group}` : ''}{regionName ? ` · ${regionName}` : ''}</h2>
              <p className="muted small">Ranked by risk among similar LGUs. Click a row for the full profile.</p>
            </div>
            <div className="controls wrap">
              <input type="search" placeholder="Search LGU, province or PSGC" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search LGUs" />
              <select value={region ?? ''} onChange={(e) => setRegion(e.target.value || null)} aria-label="Region">
                <option value="">All regions</option>
                {meta.regions.map((r) => <option key={r.region_code} value={r.region_code}>{r.region_short}</option>)}
              </select>
              <select value={lguType} onChange={(e) => setLguType(e.target.value)} aria-label="LGU type">
                <option value="">All LGU types</option>
                {meta.lgu_types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>)}
              </select>
              <select value={group ?? ''} onChange={(e) => pickGroup(e.target.value || null)} aria-label="Action group">
                <option value="">All action groups</option>
                {meta.action_groups.map((g) => <option key={g.group} value={g.group}>{g.group}</option>)}
              </select>
              <button className="btn ghost" onClick={exportCSV}>Export CSV</button>
            </div>
          </div>
          {riskQ.error && <p className="warn">{riskQ.error}</p>}
          <LguTable rows={riskQ.data?.rows ?? null} total={riskQ.data?.total ?? 0} sort={sort} desc={desc} onSort={onSort}
            onRow={setPlacePsgc} selected={placePsgc} page={page} pageSize={PAGE} onPage={setPage} />
          <p className="source">Sources: BLGF SEF FY 2009–2025 · PSA poverty 2023 · DepEd enrolment SY 2024–25. {meta.disclaimer}</p>
        </section>

        <div className="two-up">
          <RegionsCompare rows={regionsQ.data?.regions ?? null} selected={region} onPick={setRegion} />
          <ActionQueue counts={actionsQ.data?.rule_counts ?? null} prompts={actionsQ.data?.prompts ?? null} total={actionsQ.data?.total ?? 0}
            rule={rule} onRule={setRule} onLgu={setPlacePsgc}
            scope={[regionName ?? 'all regions', group ?? 'all groups'].join(' · ')} />
        </div>

        <MethodNote meta={meta} />
      </main>

      <footer className="foot">
        SEF Watch · ICARE 2026 Policy Hackathon · data {meta.data_version.split('|').slice(0, 2).join(' · ')} · rules v{meta.rule_version} · {meta.disclaimer}
      </footer>

      {settingsOpen && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}>
          <SettingsDrawer setting={rawSetting} defaults={defaults} onChange={setSetting} onClose={() => setSettingsOpen(false)}
            sensitivity={riskQ.data?.sensitivity ?? null} />
        </div>
      )}

      {placePsgc && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setPlacePsgc(null)}>
          {placeQ.data && placeQ.data.header.psgc10 === placePsgc
            ? <PlaceProfile profile={placeQ.data} disclaimer={meta.disclaimer} onClose={() => setPlacePsgc(null)} />
            : <aside className="drawer wide">{placeQ.error ? <p className="warn">{placeQ.error}</p> : <p className="muted">Loading profile…</p>}</aside>}
        </div>
      )}
    </div>
  )
}
