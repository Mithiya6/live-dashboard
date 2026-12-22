import { useCallback, useMemo, useState } from 'react'
import { config } from './config'
import { useLiveStream } from './hooks/useLiveStream'
import {
  computeKpis,
  filterBuckets,
  filterEvents,
  listServices,
  toSeries,
  type Filters,
} from './utils/metrics'
import { ConnectionBar } from './components/ConnectionBar'
import { Controls, type StreamSettings } from './components/Controls'
import { KpiCards } from './components/KpiCards'
import { LiveChart } from './components/LiveChart'
import { EventsList } from './components/EventsList'
import { StatsFooter } from './components/StatsFooter'

const INITIAL_FILTERS: Filters = { level: 'all', service: 'all', windowMs: 60_000 }

const INITIAL_SETTINGS: StreamSettings = {
  bufferSize: config.bufferSize,
  flushMs: config.flushMs,
  rate: config.mockRate,
}

export default function App() {
  const [filters, setFilters] = useState<Filters>(INITIAL_FILTERS)
  const [settings, setSettings] = useState<StreamSettings>(INITIAL_SETTINGS)

  const stream = useLiveStream({
    url: config.streamUrl,
    bufferSize: settings.bufferSize,
    flushMs: settings.flushMs,
    rate: settings.rate,
    drops: config.mockDrops,
  })
  const { events, buckets, at, stats } = stream.snapshot
  const { status } = stream

  const filtered = useMemo(() => filterEvents(events, filters, at), [events, filters, at])
  const series = useMemo(() => toSeries(filterBuckets(buckets, filters, at)), [buckets, filters, at])
  const kpis = useMemo(() => computeKpis(series, filtered, at), [series, filtered, at])

  const serviceKey = useMemo(() => listServices(events).join('|'), [events])
  const services = useMemo(() => (serviceKey ? serviceKey.split('|') : []), [serviceKey])

  const updateFilters = useCallback((next: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...next }))
  }, [])

  const updateSettings = useCallback((next: Partial<StreamSettings>) => {
    setSettings((s) => ({ ...s, ...next }))
  }, [])

  const listCoverageMs = useMemo(() => {
    const truncated = events.length >= settings.bufferSize
    if (!truncated || events.length === 0) return null
    const span = at - events[0].ts
    return filters.windowMs === 0 || span < filters.windowMs ? span : null
  }, [events, at, settings.bufferSize, filters.windowMs])

  const emptyReason = events.length === 0 ? 'none' : 'filtered'

  const loading = !stream.hasData
  const stale = stream.hasData && (status.kind === 'reconnecting' || status.kind === 'error')

  return (
    <div className="app">
      <ConnectionBar
        status={status}
        source={config.streamUrl ? 'websocket' : 'simulated'}
        onPause={stream.pause}
        onResume={stream.resume}
        onRetry={stream.retry}
      />

      {status.kind === 'error' && (
        <div className="banner banner-error" role="alert">
          {status.message} Showing the last data received. Use Retry now to reconnect.
        </div>
      )}
      {status.kind === 'reconnecting' && (
        <div className="banner" role="status">
          Connection dropped. Reconnecting automatically (attempt {status.attempt}).
          {stream.hasData && ' The data below is from before the drop.'}
        </div>
      )}
      {status.kind === 'paused' && (
        <div className="banner" role="status">
          Feed paused. New events keep filling the buffer and will show up when you resume.
        </div>
      )}

      <Controls
        filters={filters}
        services={services}
        settings={settings}
        showRate={!config.streamUrl}
        onFiltersChange={updateFilters}
        onSettingsChange={updateSettings}
        onClear={stream.clear}
      />

      <main className="grid">
        <KpiCards kpis={kpis} loading={loading} />
        <LiveChart points={series} loading={loading} stale={stale} />
        <EventsList
          events={filtered}
          loading={loading}
          stale={stale}
          emptyReason={emptyReason}
          coverageMs={listCoverageMs}
        />
      </main>

      <StatsFooter
        stats={stats}
        bufferSize={settings.bufferSize}
        buffered={events.length}
        flushMs={settings.flushMs}
      />
    </div>
  )
}
