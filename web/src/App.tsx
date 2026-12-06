import { useEffect, useMemo, useState } from 'react'
import './App.css'
import { api, settingFromDefaults, type GeoJSON, type Meta, type Setting } from './api'
import MapView from './components/MapView'
import PlaceProfile from './components/PlaceProfile'
import { LGU_COLUMNS } from './columns'
import { ContextStrip, LguTable, MethodNote, RegionProfile, RegionTable, SettingsPanel, TypologyCards } from './components/Panels'
import { TYPE_LABELS, download, toCSV } from './format'
import { useAsync, useDebounced } from './hooks'

const PAGE = 50

export default function App() {
  const metaQ = useAsync(api.meta, 'meta')
  if (metaQ.error) return <Fatal msg={metaQ.error} />
  if (!metaQ.data) return <div className="boot">Loading SEF Watch…</div>
  return <Dashboard meta={metaQ.data} />
}

function Fatal({ msg }: { msg: string }) {
  return (
    <div className="boot">
      <h1>SEF Watch</h1>
      <p>Could not reach the API: {msg}</p>
      <p className="muted">Start it with <code>.venv/bin/uvicorn api.main:app --port 8000</code> after building the outputs (<code>.venv/bin/python -m pipeline.build_sefwatch</code>).</p>
    </div>
  )
}

function Dashboard({ meta }: { meta: Meta }) {
  const defaults = useMemo(() => settingFromDefaults(meta.defaults), [meta])
  const [rawSetting, setSetting] = useState<Setting>(defaults)
  const setting = useDebounced(rawSetting, 400)
  const sKey = JSON.stringify(setting)

  // shared selection & filters
  const [region, setRegion] = useState<string | null>(null)
  const [group, setGroup] = useState<string | null>(null)
  const [lguType, setLguType] = useState('')
  const [income, setIncome] = useState('')
  const [q, setQ] = useState('')
  const dq = useDebounced(q, 300)
  const [sort, setSort] = useState('risk_rank')
  const [desc, setDesc] = useState(false)
  const [pageState, setPageState] = useState<{ key: string; page: number }>({ key: '', page: 0 })
  const [placePsgc, setPlacePsgc] = useState<string | null>(null)
  const [mapScope, setMapScope] = useState<'region' | 'lgu'>('region')
  const [regionLayer, setRegionLayer] = useState('median_risk')
  const [lguLayer, setLguLayer] = useState('risk')
  const [regSort, setRegSort] = useState('median_risk')
  const [regDesc, setRegDesc] = useState(true)

  // Any filter, sort or setting change sends the table back to page 1.
  const filterKey = JSON.stringify([region, group, lguType, income, dq, sort, desc, sKey])
  const page = pageState.key === filterKey ? pageState.page : 0
  const setPage = (p: number) => setPageState({ key: filterKey, page: p })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPlacePsgc(null)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const mapLevel: 'region' | 'lgu' = region || mapScope === 'lgu' ? 'lgu' : 'region'
  const layer = mapLevel === 'region' ? regionLayer : lguLayer

  const geoRegion = useAsync<GeoJSON>(() => api.geo('region'), 'geo-region')
  const geoLgu = useAsync<GeoJSON>(() => api.geo('lgu'), 'geo-lgu')
  const mapQ = useAsync(() => api.map(setting, mapLevel, layer), `map-${sKey}-${mapLevel}-${layer}`)
  const typQ = useAsync(() => api.typology(setting, region), `typ-${sKey}-${region}`)
  const regionsQ = useAsync(() => api.regions(setting), `reg-${sKey}`)
  const regionQ = useAsync(() => (region ? api.region(setting, region) : Promise.resolve(null)), `region-${sKey}-${region}`)
  const filters = {
    level: 'all',
    region: region ?? undefined, group: group ?? undefined, lgu_type: lguType || undefined,
    income_class: income || undefined, q: dq || undefined, sort, desc, limit: PAGE, offset: page * PAGE,
  }
  const riskQ = useAsync(() => api.risk(setting, filters), `risk-${sKey}-${JSON.stringify(filters)}`)
  const placeQ = useAsync(() => (placePsgc ? api.place(setting, placePsgc) : Promise.resolve(null)), `place-${sKey}-${placePsgc}`)

  const ctx = riskQ.data?.context ?? null
  const regionName = region ? meta.regions.find((r) => r.region_code === region)?.region_short ?? region : null
  const placeLabel = placeQ.data?.header.name ?? (regionName ? `${regionName} (region)` : 'Philippines (all regions)')
  const loading = riskQ.loading || mapQ.loading || typQ.loading || rawSetting !== setting

  const onSort = (c: string) => {
    if (c === sort) setDesc(!desc)
    else { setSort(c); setDesc(['risk', 'S', 'T', 'N', 'V', 'gap_php_total', 'untraceable_share_pooled', 'need_gap', 'low_years'].includes(c)) }
  }
  const onRegSort = (c: string) => { if (c === regSort) setRegDesc(!regDesc); else { setRegSort(c); setRegDesc(true) } }

  const exportCSV = async () => {
    const all = await api.risk(setting, { ...filters, limit: 2000, offset: 0 })
    const cols = [...LGU_COLUMNS.map((c) => c.key as string), 'secondary_tags', 'psgc10', 'sef_per_learner', 'poverty_incidence_pct', 'learners_per_school']
    const header = `# SEF Watch export | ${all.context.disclaimer} | window FY ${all.context.setting.window.join('-')} | T ${all.context.setting.T} K ${all.context.setting.K} | weights ${JSON.stringify(all.context.setting.weights)} | data ${all.context.data_version} | rules ${all.context.rule_version}\n`
    download(`sef-watch-${region ?? 'ph'}-${group ?? 'all'}.csv`, header + toCSV(all.rows as unknown as Record<string, unknown>[], cols))
  }

  return (
    <div className="app">
      <header className="top">
        <div>
          <p className="eyebrow">ICARE 2026 · Decision support for Special Education Fund accountability</p>
          <h1>SEF Watch <span>Following the School Fund</span></h1>
          <p className="intro">
            Which cities and municipalities leave SEF money <b>unspent</b>, report it in ways that <b>can't be traced</b> to schools,
            or get <b>too little SEF per learner</b> for their level of need? Click a region on the map, then a city or municipality.
          </p>
        </div>
      </header>

      <ContextStrip ctx={ctx} place={placeLabel} loading={loading} />

      <main className="grid">
        <aside className="side">
          <SettingsPanel setting={rawSetting} defaults={defaults} onChange={setSetting} sensitivity={riskQ.data?.sensitivity ?? null} />
          <MethodNote meta={meta} />
        </aside>

        <div className="content">
          <section className="panel">
            <div className="panel-head">
              <h2>{mapLevel === 'region' ? 'Philippines by region' : regionName ? `${regionName}: cities and municipalities` : 'All cities and municipalities'}</h2>
              <div className="controls">
                {!region && (
                  <div className="seg" role="group" aria-label="Map level">
                    <button className={mapScope === 'region' ? 'on' : ''} onClick={() => setMapScope('region')}>Regions</button>
                    <button className={mapScope === 'lgu' ? 'on' : ''} onClick={() => setMapScope('lgu')}>Cities &amp; municipalities</button>
                  </div>
                )}
                {region && <button className="btn" onClick={() => setRegion(null)}>← All regions</button>}
                <label>
                  Layer{' '}
                  <select value={layer} onChange={(e) => (mapLevel === 'region' ? setRegionLayer(e.target.value) : setLguLayer(e.target.value))}>
                    {Object.entries(mapLevel === 'region' ? meta.map_layers.region : meta.map_layers.lgu).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            {mapQ.error && <p className="warn">{mapQ.error}</p>}
            <MapView
              level={mapLevel}
              geo={mapLevel === 'region' ? geoRegion.data : geoLgu.data}
              data={mapQ.data}
              layer={layer}
              regionFilter={region}
              selectedPsgc={placePsgc}
              meta={meta}
              onRegion={(c) => setRegion(c)}
              onLgu={(p) => setPlacePsgc(p)}
            />
            <p className="source">
              {mapQ.data ? `${mapQ.data.label} (${mapQ.data.unit}) · ${mapQ.data.period}. ` : ''}
              {mapLevel === 'region' ? 'Click a region to zoom in and open its profile.' : 'Click a city or municipality to open its profile. Province governments have no separate shape; find them in the table.'}{' '}
              Grey = not available (never shaded as low). Boundaries: faeldon/philippines-json-maps (PSGC 3Q 2026, MIT).
            </p>
          </section>

          {region && regionQ.data && (
            <section className="panel"><RegionProfile r={regionQ.data} onLgu={setPlacePsgc} onClear={() => setRegion(null)} /></section>
          )}

          <section className="panel">
            <div className="panel-head"><h2>Action groups{regionName ? ` in ${regionName}` : ''}</h2></div>
            <TypologyCards groups={typQ.data?.groups ?? null} active={group} onPick={setGroup} disclaimer={meta.disclaimer} />
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Ranked LGUs</h2>
              <div className="controls wrap">
                <input type="search" placeholder="Search name, province or PSGC…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search LGUs" />
                <select value={region ?? ''} onChange={(e) => setRegion(e.target.value || null)} aria-label="Region filter">
                  <option value="">All regions</option>
                  {meta.regions.map((r) => <option key={r.region_code} value={r.region_code}>{r.region_short}</option>)}
                </select>
                <select value={lguType} onChange={(e) => setLguType(e.target.value)} aria-label="LGU type filter">
                  <option value="">All LGU types</option>
                  {meta.lgu_types.map((t) => <option key={t} value={t}>{TYPE_LABELS[t] ?? t}</option>)}
                </select>
                <select value={income} onChange={(e) => setIncome(e.target.value)} aria-label="Income class filter">
                  <option value="">All income classes</option>
                  {['1st', '2nd', '3rd', '4th', '5th'].map((c) => <option key={c} value={c}>{c} class</option>)}
                </select>
                <select value={group ?? ''} onChange={(e) => setGroup(e.target.value || null)} aria-label="Action group filter">
                  <option value="">All action groups</option>
                  {meta.action_groups.map((g) => <option key={g.group} value={g.group}>{g.group}</option>)}
                </select>
                <button className="btn" onClick={exportCSV}>Export CSV</button>
              </div>
            </div>
            {riskQ.error && <p className="warn">{riskQ.error}</p>}
            <LguTable rows={riskQ.data?.rows ?? null} total={riskQ.data?.total ?? 0} sort={sort} desc={desc} onSort={onSort}
              onRow={setPlacePsgc} selected={placePsgc} page={page} pageSize={PAGE} onPage={setPage} />
            <p className="source">
              Risk = weighted mix of peer percentiles (S spending gap, T traceability gap, N Need gap, V volatility) within LGU type × income class.
              Sources: BLGF SEF FY 2009–2025; PSA SAE 2023; DepEd enrolment SY 2024–25. {meta.disclaimer}
            </p>
          </section>

          <section className="panel">
            <div className="panel-head"><h2>Regional summary</h2></div>
            <RegionTable rows={regionsQ.data?.regions ?? null} selected={region} onPick={setRegion} sort={regSort} desc={regDesc} onSort={onRegSort} />
          </section>
        </div>
      </main>

      {placePsgc && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && setPlacePsgc(null)}>
          {placeQ.error && <div className="profile"><p className="warn">{placeQ.error}</p><button className="btn" onClick={() => setPlacePsgc(null)}>Close</button></div>}
          {placeQ.data
            ? <PlaceProfile profile={placeQ.data} disclaimer={meta.disclaimer} onClose={() => setPlacePsgc(null)} />
            : !placeQ.error && <div className="profile"><p>Loading profile…</p></div>}
        </div>
      )}

      <footer className="foot">
        SEF Watch · ICARE 2026 Policy Hackathon · data {meta.data_version} · rules v{meta.rule_version} · {meta.disclaimer}
      </footer>
    </div>
  )
}
