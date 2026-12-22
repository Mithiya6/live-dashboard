import { memo } from 'react'
import { LEVELS } from '../types/event'
import { BUFFER_SIZES, FLUSH_INTERVALS } from '../config'
import type { Filters } from '../utils/metrics'

export interface StreamSettings {
  bufferSize: number
  flushMs: number
  rate: number
}

interface Props {
  filters: Filters
  services: string[]
  settings: StreamSettings
  showRate: boolean
  onFiltersChange: (next: Partial<Filters>) => void
  onSettingsChange: (next: Partial<StreamSettings>) => void
  onClear: () => void
}

const WINDOWS = [
  { label: 'Last 30s', value: 30_000 },
  { label: 'Last 1m', value: 60_000 },
  { label: 'Last 5m', value: 300_000 },
  { label: 'Whole history', value: 0 },
]

const RATES = [10, 40, 200, 1000, 3000]

function withCurrent(options: readonly number[], current: number) {
  return options.includes(current) ? options : [...options, current].sort((a, b) => a - b)
}

export const Controls = memo(function Controls({
  filters,
  services,
  settings,
  showRate,
  onFiltersChange,
  onSettingsChange,
  onClear,
}: Props) {
  return (
    <section className="controls" aria-label="Filters and stream settings">
      <div className="control-group">
        <label>
          <span>Window</span>
          <select
            value={filters.windowMs}
            onChange={(e) => onFiltersChange({ windowMs: Number(e.target.value) })}
          >
            {WINDOWS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Level</span>
          <select
            value={filters.level}
            onChange={(e) => onFiltersChange({ level: e.target.value as Filters['level'] })}
          >
            <option value="all">All</option>
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Service</span>
          <select
            value={filters.service}
            onChange={(e) => onFiltersChange({ service: e.target.value })}
          >
            <option value="all">All</option>
            {services.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="control-group">
        <label>
          <span>Buffer (events)</span>
          <select
            value={settings.bufferSize}
            onChange={(e) => onSettingsChange({ bufferSize: Number(e.target.value) })}
          >
            {withCurrent(BUFFER_SIZES, settings.bufferSize).map((n) => (
              <option key={n} value={n}>
                {n.toLocaleString()}
              </option>
            ))}
          </select>
        </label>

        <label>
          <span>Refresh</span>
          <select
            value={settings.flushMs}
            onChange={(e) => onSettingsChange({ flushMs: Number(e.target.value) })}
          >
            {withCurrent(FLUSH_INTERVALS, settings.flushMs).map((n) => (
              <option key={n} value={n}>
                {n} ms
              </option>
            ))}
          </select>
        </label>

        {showRate && (
          <label>
            <span>Load (msg/s)</span>
            <select
              value={settings.rate}
              onChange={(e) => onSettingsChange({ rate: Number(e.target.value) })}
            >
              {withCurrent(RATES, settings.rate).map((r) => (
                <option key={r} value={r}>
                  {r.toLocaleString()}
                </option>
              ))}
            </select>
          </label>
        )}

        <button className="btn btn-ghost" onClick={onClear}>
          Clear
        </button>
      </div>
    </section>
  )
})
