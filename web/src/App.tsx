import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { api, settingFromDefaults, type GeoJSON, type Meta, type Setting } from './api'
import { LGU_COLUMNS } from './columns'
import MapView from './components/MapView'
import { ActionQueue, LguTable, MethodNote, RegionPanel, RegionsCompare, SettingsDrawer } from './components/Panels'
import PlaceProfile from './components/PlaceProfile'
import { GlobalSearch, Icon, Sidebar, type View } from './components/Shell'
import { PRESETS, type DetailLevel, type Preset } from './experience'
import { ActionGroupsCard, KpiRow, RegionStack, Section, TopTable } from './components/Widgets'
import { TYPE_LABELS, download, pct, toCSV } from './format'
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
  dashboard: { title: 'Dashboard', sub: 'Where reported SEF collections and spending diverge, lack school-level detail, or coincide with high learner need.' },
  ranking: { title: 'LGU Ranking', sub: 'Every city, municipality and province government, ranked among similar LGUs.' },
  regions: { title: 'Regions', sub: 'Compare the 18 regions and open a regional profile.' },
  queue: { title: 'Follow-up Queue', sub: 'What to request or check next, rule by rule.' },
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

  const [preset, setPreset] = useState<Preset>('reviewer')
  const [detailByPreset, setDetailByPreset] = useState<Record<Preset, DetailLevel>>({ reviewer: 'simple', local: 'simple' })
  const detail = detailByPreset[preset]
  const [view, setView] = useState<View>(PRESETS.reviewer.start)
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
  const [rule, setRule] = useState('high_need_chronic')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const choosePreset = (next: Preset) => {
    setPreset(next)
    setView(PRESETS[next].start)
    setSettingsOpen(false)
  }
  const chooseDetail = (next: DetailLevel) => {
    setDetailByPreset((current) => ({ ...current, [preset]: next }))
    if (next === 'simple') setSettingsOpen(false)
  }

  const effectiveLguType = view === 'ranking' ? lguType : ''
  const filterKey = JSON.stringify([region, group, effectiveLguType, dq, sort, desc, sKey])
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
  const typQ = useAsync(() => api.typology(setting, region), `typ-${sKey}-${region}`)
  const regionsQ = useAsync(() => api.regions(setting), `reg-${sKey}`)
  const regionQ = useAsync(() => (region ? api.region(setting, region) : Promise.resolve(null)), `region-${sKey}-${region}`)
  const filters = {
    level: 'all', region: region ?? undefined, group: group ?? undefined, lgu_type: effectiveLguType || undefined,
    q: dq || undefined, sort, desc, limit: PAGE, offset: page * PAGE,
  }
  const riskQ = useAsync(() => api.risk(setting, filters), `risk-${sKey}-${JSON.stringify(filters)}`)
  const topQ = useAsync(() => api.risk(setting, { level: 'all', region: region ?? undefined, group: group ?? undefined, limit: 8, sort: 'risk_rank' }),
    `top-${sKey}-${region}-${group}`)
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
  const busy = riskQ.loading || mapQ.loading || typQ.loading || regionsQ.loading || regionQ.loading || actionsQ.loading || placeQ.loading || rawSetting !== setting
  const custom = JSON.stringify(rawSetting) !== JSON.stringify(defaults)
  const filtersOn = Boolean(region || (view !== 'regions' && group) || (view === 'ranking' && lguType) || q)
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

  const nationalAdvanced = preset === 'reviewer' && detail === 'advanced' && view === 'queue'
  const splitMap = detail === 'advanced' && (view === 'queue' || view === 'ranking') && !nationalAdvanced

  const mapTitle = mapLevel === 'region' ? 'Philippines by region' : regionName ? `${regionName} · cities & municipalities` : 'All cities & municipalities'

  const filterBar = (
    <div className="filter-bar">
      <select value={region ?? ''} onChange={(e) => setRegion(e.target.value || null)} aria-label="Region">
        <option value="">All regions</option>
        {meta.regions.map((r) => <option key={r.region_code} value={r.region_code}>{r.region_short}</option>)}
      </select>
      {view === 'ranking' && (
        <select value={lguType} onChange={(e) => setLguType(e.target.value)} aria-label="LGU type">
          <option value="">All LGU types</option>
          {meta.lgu_types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>)}
        </select>
      )}
      {view !== 'regions' && (
        <select value={group ?? ''} onChange={(e) => pickGroup(e.target.value || null)} aria-label="Action group">
          <option value="">All action groups</option>
          {meta.action_groups.map((g) => <option key={g.group} value={g.group}>{g.group}</option>)}
        </select>
      )}
      {filtersOn && <button className="btn ghost sm" onClick={resetFilters}>✕ Reset</button>}
      <div className="spacer" />
      <span className="chip" title={detail === 'advanced' ? 'Analysis window, spending-to-collection threshold T, and minimum low-spending years K' : 'Analysis window'}>
        FY {ctx?.setting.window[0] ?? setting.start}–{ctx?.setting.window[1] ?? setting.end}
        {detail === 'advanced' && <> · T &lt; {pct(ctx?.setting.T ?? setting.t)} · K {ctx?.setting.K ?? setting.k}/7</>}
      </span>
      {detail === 'advanced' && <span className={`chip${custom ? ' accent' : ''}`} title="Normalized weights: Spending / Traceability / Need / Volatility">W {weightsLabel}</span>}
      {detail === 'simple' && custom && <span className="chip accent" title="Analysis settings were changed in Advanced view">Custom analysis settings</span>}
      {detail === 'advanced' && <button className="btn ghost sm" onClick={() => setSettingsOpen(true)}><Icon name="settings" size={14} /> Parameters</button>}
    </div>
  )

  const mapCard = (
    <section className="card map-card">
      <div className="card-head">
        <div>
          <h2>{mapTitle}</h2>
          <p className="muted small">{mapLevel === 'region' ? 'Click a region to explore its cities and municipalities.' : 'Click a city or municipality for its profile, or return to Regions.'}</p>
        </div>
        <div className="controls">
          <div className="seg" role="group" aria-label="Map level">
            <button className={mapScope === 'region' ? 'on' : ''} onClick={() => setMapScope('region')}>Regions</button>
            <button className={mapScope === 'lgu' ? 'on' : ''} onClick={() => setMapScope('lgu')}>Cities &amp; municipalities</button>
          </div>
          {region && <button className="btn ghost sm" onClick={() => { setRegion(null); setMapScope('region') }}>All regions</button>}
          {mapLevel === 'lgu' && (
            <select value={lguLayer} onChange={(e) => setLguLayer(e.target.value)} aria-label="Map layer">
              {LGU_LAYER_GROUPS.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.layers.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </optgroup>
              ))}
            </select>
          )}
        </div>
      </div>
      {mapLevel === 'lgu' && mapQ.error && <p className="warn">{mapQ.error}</p>}
      <MapView level={mapLevel} geo={mapLevel === 'region' ? geoRegion.data : geoLgu.data} regionGeo={geoRegion.data} data={mapLevel === 'region' ? null : mapData} layer={layer} regionFilter={region}
        selectedPsgc={placePsgc} highlightGroup={group} meta={meta} onRegion={pickRegion} onLgu={setPlacePsgc} />
      <p className="source">{mapLevel === 'region' ? 'Region boundaries only. ' : mapData ? `${mapData.label} (${mapData.unit}) · ${mapData.period}. Pale gray = not available. ` : ''}Boundaries: faeldon/philippines-json-maps (PSGC 3Q 2026, MIT).</p>
    </section>
  )

  return (
    <div className={`shell ${collapsed ? 'nav-collapsed' : ''}`}>
      <Sidebar view={view} onView={setView} onSettings={() => setSettingsOpen(true)} showSettings={detail === 'advanced'} collapsed={collapsed} queueCount={queueTotal}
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
            <div className="seg detail-switch" role="group" aria-label="Detail level">
              <button type="button" className={detail === 'simple' ? 'on' : ''} aria-pressed={detail === 'simple'} onClick={() => chooseDetail('simple')}>Simple</button>
              <button type="button" className={detail === 'advanced' ? 'on' : ''} aria-pressed={detail === 'advanced'} onClick={() => chooseDetail('advanced')}>Advanced</button>
            </div>
            {busy && <span className="chip pulse">updating…</span>}
            <button className="icon-btn" onClick={() => setView('method')} aria-label="How it works" title="How it works"><Icon name="info" size={16} /></button>
          </div>
        </header>

        <div className="page-head" key={`h-${view}`}>
          <div>
            <h1>{nationalAdvanced ? 'National / regional analysis & follow-up' : VIEW_TITLES[view].title}{regionName && view !== 'method' ? <span> · {regionName}</span> : null}</h1>
            <p>{view === PRESETS[preset].start ? PRESETS[preset].intro : VIEW_TITLES[view].sub}</p>
          </div>
        </div>

        {view !== 'method' && filterBar}

        <div className={`content view-enter ${splitMap ? 'advanced-workspace' : ''}`} key={view}>
          {splitMap && <div className="workspace-map">{mapCard}</div>}
          {(view === 'dashboard' || nationalAdvanced) && (
            <>
              <Section title="Overview" sub={`Headline indicators for ${scope}. Click or hover a card for formula details.`}>
                <KpiRow groups={typQ.data?.groups ?? null} robust={riskQ.data?.sensitivity.robust_count ?? null} regions={regionsQ.data?.regions ?? null} scope={scope} />
              </Section>

              {detail === 'advanced' ? <Section title="Map & action groups" sub="Click a region to explore its cities and municipalities, or pick an action group to filter.">
                <div className="dash-grid">
                  <div className="dash-map">{mapCard}</div>
                  <div className="dash-side">
                    {region && regionQ.data
                      ? <RegionPanel r={regionQ.data} onLgu={setPlacePsgc} onClear={() => setRegion(null)} />
                      : <ActionGroupsCard groups={typQ.data?.groups ?? null} active={group} onPick={pickGroup} />}
                  </div>
                </div>
              </Section> : <Section title="Follow-up groups" sub="Choose a group to focus the follow-up list.">
                <ActionGroupsCard groups={typQ.data?.groups ?? null} active={group} onPick={(g) => { pickGroup(g); setView('queue') }} />
              </Section>}

              {detail === 'advanced' && <Section title="Priority LGUs & regional breakdown" sub="Highest-risk LGUs among peers and regional share of flagged LGUs.">
                <div className="dash-grid bottom">
                  <TopTable rows={topQ.data?.rows ?? null} onRow={setPlacePsgc} onAll={() => setView('ranking')}
                    title={`Top priority LGUs${group ? ` · ${group}` : ''}`} />
                  <RegionStack regions={regionsQ.data?.regions ?? null} selected={region} onPick={setRegion} groupOrder={meta.action_groups.map((g) => g.group)} />
                </div>
              </Section>}
            </>
          )}

          {view === 'ranking' && (
            <section className="card">
              <div className="card-head">
                <div>
                  <h2>Ranked LGUs{group ? ` · ${group}` : ''}</h2>
                  <p className="muted small">Click a row for the full profile. Province governments are ranked only against other provinces.</p>
                </div>
                <div className="controls">
                  <input type="search" placeholder="Filter by name, province or PSGC" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Filter LGUs" />
                  {detail === 'advanced' && <button className="btn ghost" onClick={exportCSV}>Export CSV</button>}
                </div>
              </div>
              {riskQ.error && <p className="warn">{riskQ.error}</p>}
              <LguTable rows={riskQ.data?.rows ?? null} total={riskQ.data?.total ?? 0} sort={sort} desc={desc} onSort={onSort}
                onRow={setPlacePsgc} selected={placePsgc} page={page} pageSize={PAGE} onPage={setPage} detail={detail} />
              <p className="source">Sources: BLGF SEF FY 2009–2025 · PSA poverty 2023 · DepEd enrolment SY 2024–25. {meta.disclaimer}</p>
            </section>
          )}

          {view === 'regions' && (
            <div className="two-up">
              <RegionsCompare rows={regionsQ.data?.regions ?? null} selected={region} onPick={(c) => setRegion(region === c ? null : c)} />
              {region && regionQ.data
                ? <RegionPanel r={regionQ.data} onLgu={setPlacePsgc} onClear={() => setRegion(null)} />
                : <div className="card empty-state"><Icon name="regions" size={28} /><p>Pick a region from the chart or the filter above to see its profile.</p></div>}
            </div>
          )}

          {view === 'queue' && (
            <ActionQueue key={queueKey} counts={counts ?? null} prompts={actionsQ.data?.prompts ?? null} total={actionsQ.data?.total ?? 0}
              page={queuePage} pageSize={queuePageSize} onPage={(page) => setQueuePageState({ key: queueKey, page })} loading={actionsQ.loading} error={actionsQ.error}
              rule={activeRule} onRule={setRule} onLgu={setPlacePsgc} scope={[regionName ?? 'all regions', group ?? 'all groups'].join(' · ')} />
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

      {settingsOpen && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}>
          <SettingsDrawer setting={rawSetting} defaults={defaults} onChange={setSetting} onClose={() => setSettingsOpen(false)} sensitivity={riskQ.data?.sensitivity ?? null} />
        </div>
      )}
      {placePsgc && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setPlacePsgc(null)}>
          {placeQ.data && placeQ.data.header.psgc10 === placePsgc
            ? <PlaceProfile profile={placeQ.data} disclaimer={meta.disclaimer} onClose={() => setPlacePsgc(null)} preset={preset} detail={detail} />
            : <aside className="drawer wide">{placeQ.error ? <p className="warn">{placeQ.error}</p> : <p className="muted">Loading profile…</p>}</aside>}
        </div>
      )}
    </div>
  )
}
