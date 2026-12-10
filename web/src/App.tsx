import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import { api, settingFromDefaults, type GeoJSON, type Meta, type Setting } from './api'
import { LGU_COLUMNS } from './columns'
import FilterBar from './components/FilterBar'
import GenerateMenu from './components/GenerateMenu'
import Map3D from './components/Map3D'
import MapView from './components/MapView'
import Overview from './components/Overview'
import { ActionQueue, LguTable, MethodNote, RegionPanel, RegionsCompare, SettingsDrawer } from './components/Panels'
import PlaceProfile from './components/PlaceProfile'
import RegionReportPreview from './components/RegionReport'
import { GlobalSearch, Icon, Sidebar, type View } from './components/Shell'
import { PRESETS, type Preset } from './experience'
import { INDICATORS_3D } from './map3d'
import { ActionGroupsCard, RegionStack } from './components/Widgets'
import { download, pct, toCSV } from './format'
import { applyTheme, initialTheme, saveTheme, type ThemeMode } from './theme'
import { useAsync, useDebounced } from './hooks'

const PAGE = 25
const RULE_ORDER = ['high_need_chronic', 'chronic_low_ratio', 'national_support_candidate', 'high_traceability_share', 'robust_risk', 'crowding_alert', 'unusual_year', 'data_verification']

// Municipality indicators appear after choosing a region; the first map shows boundaries only.
const LGU_LAYER_GROUPS: { label: string; layers: [string, string][] }[] = [
  { label: 'Key questions', layers: [
    ['action_group', 'What follow-up does each LGU need?'],
    ['pooled_ratio', 'Spending-to-collection ratio (share spent)'],
    ['untraceable', "How much spending can't be traced to schools?"],
    ['need_gap', 'Where is need high but school funding low?'],
  ] },
  { label: 'More detail', layers: [['risk', 'Overall risk score (0–1)'], ['gap_php', 'Collection–spending gap (₱ total)'], ['crowding_alert', 'Crowded schools']] },
]
const VIEW_TITLES: Record<View, { title: string; sub: string }> = {
  overview: { title: 'Overview', sub: 'What needs attention, and where to start.' },
  ranking: { title: 'Find an LGU', sub: 'Search any city, municipality or province government and open its record.' },
  queue: { title: 'Follow-ups', sub: 'Pick a reason, open an LGU, and see what to check next.' },
  explore: { title: 'Explore', sub: 'Compare places on the map and across the 18 regions.' },
  method: { title: 'Method & Sources', sub: 'How the gaps, scores and action groups are computed.' },
}

export default function App() {
  const metaQ = useAsync(api.meta, 'meta')
  if (metaQ.error) return <Fatal msg={metaQ.error} />
  if (!metaQ.data) return <div className="boot"><div className="logo-mark"><img src="/logo.png" alt="" /></div> Loading EDU-MONEYTOR…</div>
  return <Dashboard meta={metaQ.data} />
}

function Fatal({ msg }: { msg: string }) {
  return (
    <div className="boot">
      <div className="logo-mark" aria-hidden><img src="/logo.png" alt="" /></div>
      <h1>EDU-MONEYTOR</h1>
      <p>The EDU-MONEYTOR data service could not be reached ({msg}).</p>
      <p className="muted">Ensure the local API server is running and pre-computed outputs are available, then reload this page.</p>
    </div>
  )
}

function Dashboard({ meta }: { meta: Meta }) {
  const defaults = useMemo(() => settingFromDefaults(meta.defaults), [meta])
  const [rawSetting, setSetting] = useState<Setting>(defaults)
  const setting = useDebounced(rawSetting, 400)
  const sKey = JSON.stringify(setting)

  const [theme, setTheme] = useState<ThemeMode>(initialTheme)
  const toggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next) // before the re-render, so charts and maps read the new colors
    saveTheme(next)
    setTheme(next)
  }
  const [preset, setPreset] = useState<Preset>('reviewer')
  const [view, setView] = useState<View>('overview')
  const [collapsed, setCollapsed] = useState(false)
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
  const [lguLayer, setLguLayer] = useState('action_group')
  const [mapMode, setMapMode] = useState<'2d' | '3d'>('2d')
  const [indicatorKey, setIndicatorKey] = useState(INDICATORS_3D[0].key)
  const [rule, setRule] = useState('high_need_chronic')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [mapFull, setMapFull] = useState(false)
  const [reportRegion, setReportRegion] = useState<string | null>(null)
  const closeRegionReport = useCallback(() => setReportRegion(null), [setReportRegion])
  const choosePreset = (next: Preset) => {
    setPreset(next)
    setView(PRESETS[next].start)
    setSettingsOpen(false)
  }

  const effectiveLguType = view === 'ranking' ? lguType : ''
  const filterKey = JSON.stringify([region, group, effectiveLguType, dq, sort, desc, sKey])
  const page = pageState.key === filterKey ? pageState.page : 0
  const setPage = (p: number) => setPageState({ key: filterKey, page: p })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Close an open panel first; a second press leaves the full-screen map.
      if (!placePsgc && !settingsOpen) setMapFull(false)
      setPlacePsgc(null)
      setSettingsOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [placePsgc, settingsOpen])

  const pickGroup = (g: string | null) => {
    setGroup(g || null)
    if (g) {
      setLguLayer('action_group')
      if (!region) setMapScope('lgu')
    }
  }
  const resetFilters = () => { setRegion(null); setGroup(null); setLguType(''); setQ('') }

  const mapLevel: 'region' | 'lgu' = mapScope
  const pickRegion = (code: string | null) => {
    if (code === null) {
      setRegion(null)
      setMapScope('region')
    } else if (mapScope === 'region' && region === code) {
      setRegion(null)
    } else {
      setRegion(code)
      setMapScope('lgu')
    }
  }
  const layer = mapLevel === 'region' ? 'boundaries' : lguLayer

  const geoRegion = useAsync<GeoJSON>(() => api.geo('region'), 'geo-region')
  const geoLgu = useAsync<GeoJSON>(() => api.geo('lgu'), 'geo-lgu')
  const mapQ = useAsync(() => api.map(setting, 'lgu', lguLayer), `map-${sKey}-lgu-${lguLayer}`)
  const mapData = mapQ.loading ? null : mapQ.data
  // 3D raises one indicator at a time: regions nationally, or the selected region's cities and municipalities.
  const is3d = mapMode === '3d'
  const level3d: 'region' | 'lgu' = region ? 'lgu' : 'region'
  const indicator = INDICATORS_3D.find((i) => i.key === indicatorKey) ?? INDICATORS_3D[0]
  const map3dQ = useAsync(async () => {
    if (!is3d) return null
    const [height, groups] = await Promise.all([
      api.map(setting, level3d, indicator.layer[level3d]),
      level3d === 'lgu' ? api.map(setting, 'lgu', 'action_group') : null,
    ])
    return { ...height, groups: groups?.values ?? null }
  }, `map3d-${is3d}-${sKey}-${level3d}-${indicator.key}`)
  const data3d = map3dQ.loading ? null : map3dQ.data
  const typQ = useAsync(() => api.typology(setting, region), `typ-${sKey}-${region}`)
  const regionsQ = useAsync(() => api.regions(setting), `reg-${sKey}`)
  const robustQ = useAsync(() => api.actions(setting, { rule: 'robust_risk', region: region ?? undefined, limit: 1 }), `robust-${sKey}-${region}`)
  const regionQ = useAsync(() => (region ? api.region(setting, region) : Promise.resolve(null)), `region-${sKey}-${region}`)
  const filters = {
    level: 'all', region: region ?? undefined, group: group ?? undefined, lgu_type: effectiveLguType || undefined,
    q: dq || undefined, sort, desc, limit: PAGE, offset: page * PAGE,
  }
  const riskQ = useAsync(() => api.risk(setting, filters), `risk-${sKey}-${JSON.stringify(filters)}`)
  const queueKey = JSON.stringify([sKey, rule, region, group])
  const [queuePageState, setQueuePageState] = useState({ key: '', page: 0 })
  const queuePage = queuePageState.key === queueKey ? queuePageState.page : 0
  const queuePageSize = 10
  const actionsQ = useAsync(async () => {
    const res = await api.actions(setting, { rule, region: region ?? undefined, group: group ?? undefined, limit: queuePageSize, offset: queuePage * queuePageSize })
    const first = RULE_ORDER.find((r) => res.rule_counts[r])
    if (!res.rule_counts[rule] && first && first !== rule) {
      return api.actions(setting, { rule: first, region: region ?? undefined, group: group ?? undefined, limit: queuePageSize, offset: queuePage * queuePageSize })
    }
    return res
  }, `act-${queueKey}-${queuePage}`)
  const placeQ = useAsync(() => (placePsgc ? api.place(setting, placePsgc) : Promise.resolve(null)), `place-${sKey}-${placePsgc}`)

  const counts = actionsQ.data?.rule_counts
  const firstRule = counts ? RULE_ORDER.find((r) => counts[r]) : undefined
  const activeRule = counts && !counts[rule] && firstRule ? firstRule : rule

  const ctx = riskQ.data?.context ?? null
  const regionName = region ? meta.regions.find((r) => r.region_code === region)?.region_short ?? region : null
  const scope = regionName ?? 'Philippines'
  const busy = riskQ.loading || mapQ.loading || map3dQ.loading || typQ.loading || regionsQ.loading || regionQ.loading || actionsQ.loading || placeQ.loading || rawSetting !== setting
  const custom = JSON.stringify(rawSetting) !== JSON.stringify(defaults)
  // Badge = the queue's first tab (Priority review), so the number matches what opens.
  const queueTotal = counts ? (counts.high_need_chronic ?? 0) : null

  const activeWeights = ctx?.setting.weights_normalized
  const weightsLabel = activeWeights
    ? [activeWeights.S, activeWeights.T, activeWeights.N, activeWeights.V].map((w) => Math.round((w ?? 0) * 100)).join('/')
    : (() => {
        const sum = setting.w_s + setting.w_t + setting.w_n + setting.w_v || 1
        return [setting.w_s, setting.w_t, setting.w_n, setting.w_v].map((w) => Math.round((w / sum) * 100)).join('/')
      })()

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
    const header = `# EDU-MONEYTOR export | ${c.disclaimer} | window FY ${c.setting.window.join('-')} | T ${c.setting.T} K ${c.setting.K} | weights ${JSON.stringify(c.setting.weights)} | data ${c.data_version} | rules ${c.rule_version}\n`
    download(`edu-moneytor-${region ?? 'ph'}-${group ?? 'all'}.csv`, header + toCSV(all.rows as unknown as Record<string, unknown>[], cols))
  }

  const shownLevel = is3d ? level3d : mapLevel
  const mapTitle = shownLevel === 'region' ? 'Philippines by region' : regionName ? `${regionName} · cities & municipalities` : 'All cities & municipalities'

  // Each view shows only the filters that change what is on it.
  const listFilters = view === 'ranking' || view === 'queue' || view === 'explore'
  const filterBar = (
    <FilterBar meta={meta} region={region} onRegion={setRegion} onReset={resetFilters}
      group={group} onGroup={listFilters ? pickGroup : undefined}
      lguType={lguType} onLguType={view === 'ranking' ? setLguType : undefined}
      query={q} onQuery={view === 'ranking' ? setQ : undefined}>
      <span className="chip" title="Analysis window, spending-to-collection threshold T, and minimum low-spending years K">
        FY {ctx?.setting.window[0] ?? setting.start}–{ctx?.setting.window[1] ?? setting.end} · T &lt; {pct(ctx?.setting.T ?? setting.t)} · K {ctx?.setting.K ?? setting.k}/7
      </span>
      <span className={`chip${custom ? ' accent' : ''}`} title="Normalized weights: Spending / Traceability / Need / Volatility">W {weightsLabel}</span>
      <button className="btn ghost sm" onClick={() => setSettingsOpen(true)}><Icon name="settings" size={14} /> Parameters</button>
      <GenerateMenu onCSV={exportCSV} onPDF={() => setReportRegion(region)} regionName={region ? regionName ?? region : null} />
    </FilterBar>
  )

  const mapCard = (
    <section className={`card map-card${mapFull ? ' full' : ''}`}>
      <div className="card-head">
        <div>
          <h2>{mapTitle}</h2>
          <p className="muted small">{shownLevel === 'region' ? 'Click a region to explore its cities and municipalities.' : is3d ? 'Click a city or municipality for its profile.' : 'Click a city or municipality for its profile, or return to Regions.'}</p>
        </div>
        <div className="controls">
          <div className="seg" role="group" aria-label="Map mode">
            <button className={!is3d ? 'on' : ''} aria-pressed={!is3d} onClick={() => setMapMode('2d')}>2D</button>
            <button className={is3d ? 'on' : ''} aria-pressed={is3d} onClick={() => setMapMode('3d')}>3D</button>
          </div>
          <div className="seg" role="group" aria-label="Map level">
            <button className={shownLevel === 'region' ? 'on' : ''} aria-pressed={shownLevel === 'region'} onClick={() => { setRegion(null); setMapScope('region') }}>Regions</button>
            {/* 3D draws one region at a time, so it needs a region before it can show LGUs. */}
            <button className={shownLevel === 'lgu' ? 'on' : ''} aria-pressed={shownLevel === 'lgu'} disabled={is3d && !region}
              title={is3d && !region ? 'In 3D, click a region on the map first' : undefined} onClick={() => setMapScope('lgu')}>LGU</button>
          </div>
          <button className="icon-btn map-full-btn" onClick={() => setMapFull(!mapFull)} aria-pressed={mapFull}
            aria-label={mapFull ? 'Exit full screen' : 'Full-screen map'} title={mapFull ? 'Exit full screen (Esc)' : 'Full-screen map'}>
            <Icon name={mapFull ? 'shrink' : 'expand'} size={16} />
          </button>
        </div>
      </div>
      {(is3d || mapLevel === 'lgu') && (
        <div className="map-question">
          {is3d ? (
            <select value={indicatorKey} onChange={(e) => setIndicatorKey(e.target.value)} aria-label="Height indicator">
              {INDICATORS_3D.map((i) => <option key={i.key} value={i.key}>Height: {i.label}</option>)}
            </select>
          ) : (
            <select value={lguLayer} onChange={(e) => setLguLayer(e.target.value)} aria-label="Map layer">
              {LGU_LAYER_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.layers.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </optgroup>
              ))}
            </select>
          )}
        </div>
      )}
      {is3d ? (
        <>
          {map3dQ.error && <p className="warn">{map3dQ.error} <button className="btn ghost sm" onClick={() => setMapMode('2d')}>Back to 2D map</button></p>}
          <Map3D key={region ?? 'ph'} level={level3d} geo={level3d === 'region' ? geoRegion.data : geoLgu.data} regionFilter={region} data={data3d} meta={meta}
            indicator={indicator}
            highlightGroup={group} selectedPsgc={placePsgc} onRegion={(code) => { setRegion(code); setMapScope('lgu') }} onLgu={setPlacePsgc} />
          <p className="source">{data3d ? `${data3d.label} (${data3d.unit}) · ${data3d.period}. ` : ''}Source: BLGF SEF panel. Boundaries: faeldon/philippines-json-maps (PSGC 3Q 2026, MIT). Province governments have no map shape; reach them through search. {meta.disclaimer}</p>
        </>
      ) : (
        <>
          {mapLevel === 'lgu' && mapQ.error && <p className="warn">{mapQ.error}</p>}
          <MapView level={mapLevel} geo={mapLevel === 'region' ? geoRegion.data : geoLgu.data} regionGeo={geoRegion.data} data={mapLevel === 'region' ? null : mapData} layer={layer} regionFilter={region}
            selectedPsgc={placePsgc} highlightGroup={group} meta={meta} onRegion={pickRegion} onLgu={setPlacePsgc} />
          <p className="source">{mapLevel === 'region' ? 'Region boundaries only. ' : mapData ? `${mapData.label} (${mapData.unit}) · ${mapData.period}. Pale gray = not available. ` : ''}Boundaries: faeldon/philippines-json-maps (PSGC 3Q 2026, MIT).</p>
        </>
      )}
    </section>
  )

  return (
    <div className={`shell ${collapsed ? 'nav-collapsed' : ''}`}>
      <Sidebar view={view} onView={setView} onSettings={() => setSettingsOpen(true)} collapsed={collapsed} queueCount={queueTotal}
        version={`rules v${meta.rule_version} · ${meta.data_version.split('|')[1] ?? ''}`} />

      <div className="main">
        <header className="topbar">
          <button className="icon-btn" onClick={() => setCollapsed(!collapsed)} aria-label="Toggle sidebar" title="Toggle sidebar">
            <span style={{ display: 'inline-flex', transform: collapsed ? 'rotate(180deg)' : undefined }}><Icon name="collapse" size={16} /></span>
          </button>
          <GlobalSearch setting={setting} onPick={setPlacePsgc} />
          <div className="top-right">
            <label className="preset-select">View as
              <select value={preset} onChange={(e) => choosePreset(e.target.value as Preset)} aria-label="View as">
                {(Object.keys(PRESETS) as Preset[]).map((key) => <option key={key} value={key}>{PRESETS[key].label}</option>)}
              </select>
            </label>
            {busy && <span className="chip pulse">updating…</span>}
            <button className="icon-btn" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`} title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
            </button>
            <button className="icon-btn" onClick={() => setView('method')} aria-label="How it works" title="How it works"><Icon name="info" size={16} /></button>
          </div>
        </header>

        <div className="page-head" key={`h-${view}`}>
          <div>
            <h1>{VIEW_TITLES[view].title}{regionName && view !== 'method' ? <span> · {regionName}</span> : null}</h1>
            <p>{view === PRESETS[preset].start ? PRESETS[preset].intro : VIEW_TITLES[view].sub}</p>
          </div>
        </div>

        {view !== 'method' && filterBar}

        <div className="content view-enter" key={`${view}-${theme}`}>
          {view === 'overview' && (
            <Overview preset={preset} groups={typQ.data?.groups ?? null} robust={robustQ.data?.total ?? null} regions={regionsQ.data?.regions ?? null} scope={scope} onView={setView} onGroup={(g) => { pickGroup(g); setView('queue') }} />
          )}

          {view === 'ranking' && (
            <section className="card">
              <div className="card-head">
                <input className="find-input" type="search" placeholder="Search by LGU name, province or PSGC" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search LGUs in results" />
              </div>
              <p className="muted small results-note">Select an LGU to open its record. Province governments are ranked only against other provinces.</p>
              {riskQ.error && <p className="warn">{riskQ.error}</p>}
              <LguTable rows={riskQ.data?.rows ?? null} total={riskQ.data?.total ?? 0} sort={sort} desc={desc} onSort={onSort}
                onRow={setPlacePsgc} selected={placePsgc} page={page} pageSize={PAGE} onPage={setPage} />
              <p className="source">Sources: BLGF SEF FY 2009–2025 · PSA poverty 2023 · DepEd enrolment SY 2024–25. {meta.disclaimer}</p>
            </section>
          )}

          {view === 'queue' && (
            <ActionQueue key={queueKey} counts={counts ?? null} prompts={actionsQ.data?.prompts ?? null} total={actionsQ.data?.total ?? 0}
              page={queuePage} pageSize={queuePageSize} onPage={(page) => setQueuePageState({ key: queueKey, page })} loading={actionsQ.loading} error={actionsQ.error}
              rule={activeRule} onRule={setRule} onLgu={setPlacePsgc} scope={[regionName ?? 'all regions', group ?? 'all groups'].join(' · ')} />
          )}

          {view === 'explore' && (
            <>
              <div className="dash-grid">
                <div className="dash-map">{mapCard}</div>
                <div className="dash-side">
                  {region && regionQ.data
                    ? <RegionPanel r={regionQ.data} onLgu={setPlacePsgc} onClear={() => setRegion(null)} />
                    : <ActionGroupsCard groups={typQ.data?.groups ?? null} active={group} onPick={pickGroup} />}
                </div>
              </div>
              <div className="two-up">
                <RegionsCompare rows={regionsQ.data?.regions ?? null} selected={region} onPick={(c) => setRegion(region === c ? null : c)} />
                <RegionStack regions={regionsQ.data?.regions ?? null} selected={region} onPick={setRegion} groupOrder={meta.action_groups.map((g) => g.group)} />
              </div>
            </>
          )}

          {view === 'method' && (
            <>
              <div className="explain">
                <div className="card"><b>1. Collection–spending gap</b><p>Recurring low spending relative to reported SEF collections (spending-to-collection ratio, FY 2019–2025).</p></div>
                <div className="card"><b>2. Traceability gap</b><p>Spent, but reported as General Administration or "Others" — we cannot see which school level got it.</p></div>
                <div className="card"><b>3. Need gap</b><p>Poor, crowded places where little SEF reaches each learner, compared with similar LGUs.</p></div>
                <div className="card"><b>Action groups</b><p>Each LGU gets one suggested follow-up. These are review prompts, not findings of wrongdoing.</p></div>
              </div>
              <MethodNote meta={meta} open />
            </>
          )}
        </div>

        <footer className="foot">EDU-MONEYTOR · ICARE 2026 Policy Hackathon · data {meta.data_version.split('|').slice(0, 2).join(' · ')} · rules v{meta.rule_version} · {meta.disclaimer}</footer>
      </div>

      {reportRegion && <RegionReportPreview code={reportRegion} setting={setting} meta={meta} onClose={closeRegionReport} />}
      {settingsOpen && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}>
          <SettingsDrawer setting={rawSetting} defaults={defaults} onChange={setSetting} onClose={() => setSettingsOpen(false)} sensitivity={riskQ.data?.sensitivity ?? null} />
        </div>
      )}
      {placePsgc && (
        <div className="scrim" key={theme} onClick={(e) => e.target === e.currentTarget && setPlacePsgc(null)}>
          {placeQ.data && placeQ.data.header.psgc10 === placePsgc
            ? <PlaceProfile profile={placeQ.data} disclaimer={meta.disclaimer} onClose={() => setPlacePsgc(null)} preset={preset} sources={meta.sources} />
            : <aside className="drawer wide">{placeQ.error ? <p className="warn">{placeQ.error}</p> : <p className="muted">Loading profile…</p>}</aside>}
        </div>
      )}
    </div>
  )
}
