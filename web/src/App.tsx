import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { api, settingFromDefaults, type GeoJSON, type Meta, type Setting } from './api'
import { LGU_COLUMNS } from './columns'
import MapView from './components/MapView'
import { ActionQueue, LguTable, MethodNote, RegionPanel, RegionsCompare, SettingsDrawer } from './components/Panels'
import PlaceProfile from './components/PlaceProfile'
import { GlobalSearch, Icon, Sidebar, type View } from './components/Shell'
import { GroupDonut, GroupGuide, KpiRow, RegionStack, Section, TopTable } from './components/Widgets'
import { TYPE_LABELS, download, pct, toCSV } from './format'
import { useAsync, useDebounced } from './hooks'

const PAGE = 25
const RULE_ORDER = ['high_need_chronic', 'chronic_low_ratio', 'national_support_candidate', 'high_traceability_share', 'robust_risk', 'crowding_alert', 'unusual_year', 'data_verification']

// Map layers grouped the same way at both levels (Overview / Spending / Traceability / Need).
// Map menus are phrased as plain questions; technical layers sit under "More detail".
const LGU_LAYER_GROUPS: { label: string; layers: [string, string][] }[] = [
  { label: 'Key questions', layers: [
    ['action_group', 'What follow-up does each LGU need?'],
    ['pooled_ratio', 'How much of the school fund gets spent?'],
    ['untraceable', "How much spending can't be traced to schools?"],
    ['need_gap', 'Where is need high but school funding low?'],
  ] },
  { label: 'More detail', layers: [['risk', 'Overall risk score (0–1)'], ['gap_php', 'How much money went unspent? (₱ total)'], ['crowding_alert', 'Crowded schools']] },
]
const REGION_LAYER_GROUPS: { label: string; layers: [string, string][] }[] = [
  { label: 'Key questions', layers: [
    ['median_risk', 'Where is follow-up most needed?'],
    ['pooled_ratio', 'How much of the school fund gets spent?'],
    ['untraceable', "How much spending can't be traced to schools?"],
    ['need_gap', 'Where is need high but school funding low?'],
  ] },
  { label: 'More detail', layers: [['pct_chronic', 'How many LGUs repeatedly underspend? (% of LGUs)'], ['gap_php', 'How much money went unspent? (₱ total)'], ['literacy', 'Functional literacy (2024)']] },
]

const VIEW_TITLES: Record<View, { title: string; sub: string }> = {
  dashboard: { title: 'Dashboard', sub: 'Where is the school fund not spent, not traceable, or not reaching learners who need it?' },
  ranking: { title: 'LGU Ranking', sub: 'Every city, municipality and province government, ranked among similar LGUs.' },
  regions: { title: 'Regions', sub: 'Compare the 18 regions and open a regional profile.' },
  queue: { title: 'Follow-up Queue', sub: 'What to request or check next, rule by rule.' },
  method: { title: 'Method & Sources', sub: 'How the gaps, scores and action groups are computed.' },
}

export default function App() {
  const metaQ = useAsync(api.meta, 'meta')
  if (metaQ.error) return <Fatal msg={metaQ.error} />
  if (!metaQ.data) return <div className="boot"><div className="logo-mark"><span>₱</span></div> Loading EDU-Moneytor…</div>
  return <Dashboard meta={metaQ.data} />
}

function Fatal({ msg }: { msg: string }) {
  return (
    <div className="boot">
      <h1>EDU-Moneytor</h1>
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

  const [view, setView] = useState<View>('dashboard')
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
  const [regionLayer, setRegionLayer] = useState('median_risk')
  const [lguLayer, setLguLayer] = useState('action_group')
  const [rule, setRule] = useState('high_need_chronic')
  const [settingsOpen, setSettingsOpen] = useState(false)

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

  const pickGroup = (g: string | null) => {
    setGroup(g || null)
    if (g) {
      setLguLayer('action_group')
      if (!region) setMapScope('lgu')
    }
  }
  const resetFilters = () => { setRegion(null); setGroup(null); setLguType(''); setQ('') }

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
  const topQ = useAsync(() => api.risk(setting, { level: 'all', region: region ?? undefined, group: group ?? undefined, lgu_type: lguType || undefined, limit: 8, sort: 'risk_rank' }),
    `top-${sKey}-${region}-${group}-${lguType}`)
  const actionsQ = useAsync(() => api.actions(setting, { rule, region: region ?? undefined, group: group ?? undefined, limit: 200 }), `act-${sKey}-${rule}-${region}-${group}`)
  const placeQ = useAsync(() => (placePsgc ? api.place(setting, placePsgc) : Promise.resolve(null)), `place-${sKey}-${placePsgc}`)

  const counts = actionsQ.data?.rule_counts
  const firstRule = counts ? RULE_ORDER.find((r) => counts[r]) : undefined
  if (counts && !counts[rule] && firstRule && firstRule !== rule) setRule(firstRule)

  const ctx = riskQ.data?.context ?? null
  const regionName = region ? meta.regions.find((r) => r.region_code === region)?.region_short ?? region : null
  const scope = regionName ?? 'Philippines'
  const busy = riskQ.loading || mapQ.loading || typQ.loading || rawSetting !== setting
  const custom = JSON.stringify(rawSetting) !== JSON.stringify(defaults)
  const filtersOn = Boolean(region || group || lguType || q)
  // Badge = the queue's first tab (Priority review), so the number matches what opens.
  const queueTotal = counts ? (counts.high_need_chronic ?? 0) : null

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
    const header = `# EDU-Moneytor export | ${c.disclaimer} | window FY ${c.setting.window.join('-')} | T ${c.setting.T} K ${c.setting.K} | weights ${JSON.stringify(c.setting.weights)} | data ${c.data_version} | rules ${c.rule_version}\n`
    download(`edu-moneytor-${region ?? 'ph'}-${group ?? 'all'}.csv`, header + toCSV(all.rows as unknown as Record<string, unknown>[], cols))
  }

  const layerGroups = mapLevel === 'region' ? REGION_LAYER_GROUPS : LGU_LAYER_GROUPS
  const mapTitle = mapLevel === 'region' ? 'Philippines by region' : regionName ? `${regionName} · cities & municipalities` : 'All cities & municipalities'

  const filterBar = (
    <div className="filter-bar">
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
      {filtersOn && <button className="btn ghost sm" onClick={resetFilters}>✕ Reset</button>}
      <div className="spacer" />
      <span className="chip">FY {ctx?.setting.window[0] ?? '…'}–{ctx?.setting.window[1] ?? '…'}</span>
      <span className="chip">low year &lt; {ctx ? pct(ctx.setting.T) : '…'} · chronic {ctx?.setting.K ?? '…'}/7</span>
      {custom && <span className="chip accent">custom weights</span>}
      <button className="btn ghost sm" onClick={() => setSettingsOpen(true)}><Icon name="settings" size={14} /> Adjust</button>
    </div>
  )

  const mapCard = (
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
          ) : <button className="btn ghost sm" onClick={() => setRegion(null)}>✕ Reset map</button>}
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
      <p className="source">{mapQ.data ? `${mapQ.data.label} · ${mapQ.data.period}. ` : ''}Grey = not available. Boundaries: faeldon/philippines-json-maps (PSGC 3Q 2026, MIT).</p>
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
            {busy && <span className="chip pulse">updating…</span>}
            <button className="icon-btn" onClick={() => setView('method')} aria-label="How it works" title="How it works"><Icon name="info" size={16} /></button>
          </div>
        </header>

        <div className="page-head" key={`h-${view}`}>
          <div>
            <h1>{VIEW_TITLES[view].title}{regionName && view !== 'method' ? <span> · {regionName}</span> : null}</h1>
            <p>{VIEW_TITLES[view].sub}</p>
          </div>
        </div>

        {view !== 'method' && filterBar}

        <div className="content view-enter" key={view}>
          {view === 'dashboard' && (
            <>
              <Section step={1} title="Overview" sub={`The headline numbers for ${scope}. Hover or tap a card to see how it is calculated.`}>
                <KpiRow groups={typQ.data?.groups ?? null} robust={riskQ.data?.sensitivity.robust_count ?? null} regions={regionsQ.data?.regions ?? null} scope={scope} />
              </Section>

              <Section step={2} title="Where to look" sub="Click a region on the map to zoom in, or pick an action group to highlight its LGUs.">
                <div className="dash-grid">
                  <div className="dash-map">{mapCard}</div>
                  <div className="dash-side">
                    {region && regionQ.data
                      ? <RegionPanel r={regionQ.data} onLgu={setPlacePsgc} onClear={() => setRegion(null)} />
                      : <>
                        <GroupDonut groups={typQ.data?.groups ?? null} active={group} onPick={pickGroup} />
                        <GroupGuide groups={typQ.data?.groups ?? null} active={group} onPick={pickGroup} />
                      </>}
                  </div>
                </div>
              </Section>

              <Section step={3} title="Who to act on first" sub="The highest-risk LGUs, and how follow-up needs differ across regions.">
                <div className="dash-grid bottom">
                  <TopTable rows={topQ.data?.rows ?? null} onRow={setPlacePsgc} onAll={() => setView('ranking')}
                    title={`Top priority LGUs${group ? ` · ${group}` : ''}`} />
                  <RegionStack regions={regionsQ.data?.regions ?? null} selected={region} onPick={setRegion} groupOrder={meta.action_groups.map((g) => g.group)} />
                </div>
              </Section>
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
                  <button className="btn ghost" onClick={exportCSV}>Export CSV</button>
                </div>
              </div>
              {riskQ.error && <p className="warn">{riskQ.error}</p>}
              <LguTable rows={riskQ.data?.rows ?? null} total={riskQ.data?.total ?? 0} sort={sort} desc={desc} onSort={onSort}
                onRow={setPlacePsgc} selected={placePsgc} page={page} pageSize={PAGE} onPage={setPage} />
              <p className="source">Sources: BLGF SEF FY 2009–2025 · PSA poverty 2023 · DepEd enrolment SY 2024–25. {meta.disclaimer}</p>
            </section>
          )}

          {view === 'regions' && (
            <div className="two-up">
              <RegionsCompare rows={regionsQ.data?.regions ?? null} selected={region} onPick={setRegion} />
              {region && regionQ.data
                ? <RegionPanel r={regionQ.data} onLgu={setPlacePsgc} onClear={() => setRegion(null)} />
                : <div className="card empty-state"><Icon name="regions" size={28} /><p>Pick a region from the chart or the filter above to see its profile.</p></div>}
            </div>
          )}

          {view === 'queue' && (
            <ActionQueue counts={counts ?? null} prompts={actionsQ.data?.prompts ?? null} total={actionsQ.data?.total ?? 0}
              rule={rule} onRule={setRule} onLgu={setPlacePsgc} scope={[regionName ?? 'all regions', group ?? 'all groups'].join(' · ')} />
          )}

          {view === 'method' && (
            <>
              <div className="explain">
                <div className="card"><b>1. Spending gap</b><p>Collected but not spent in the same year, repeatedly (share of collections spent, FY 2019–2025).</p></div>
                <div className="card"><b>2. Traceability gap</b><p>Spent, but reported as General Administration or "Others" — we cannot see which school level got it.</p></div>
                <div className="card"><b>3. Need gap</b><p>Poor, crowded places where little SEF reaches each learner, compared with similar LGUs.</p></div>
                <div className="card"><b>Action groups</b><p>Each LGU gets one suggested follow-up. These are review prompts, not findings of wrongdoing.</p></div>
              </div>
              <MethodNote meta={meta} open />
            </>
          )}
        </div>

        <footer className="foot">EDU-Moneytor · ICARE 2026 Policy Hackathon · data {meta.data_version.split('|').slice(0, 2).join(' · ')} · rules v{meta.rule_version} · {meta.disclaimer}</footer>
      </div>

      {settingsOpen && (
        <div className="scrim" onClick={(e) => e.target === e.currentTarget && setSettingsOpen(false)}>
          <SettingsDrawer setting={rawSetting} defaults={defaults} onChange={setSetting} onClose={() => setSettingsOpen(false)} sensitivity={riskQ.data?.sensitivity ?? null} />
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
