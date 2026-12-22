import type { Level, StreamEvent } from '../types/event'
import type { Bucket, Cell } from './buckets'
import { percentile } from './helpers'

export interface Filters {
  level: Level | 'all'
  service: string
  windowMs: number
}

export interface Kpis {
  total: number
  perSecond: number
  errors: number
  warnings: number
  avgLatency: number
  p95Latency: number
}

export interface SeriesPoint {
  t: number
  avg: number
  errors: number
  warnings: number
  count: number
}

function matches(f: Filters, service: string, level: Level) {
  return (f.level === 'all' || f.level === level) && (f.service === 'all' || f.service === service)
}

export function filterEvents(events: StreamEvent[], f: Filters, now: number) {
  const from = f.windowMs > 0 ? now - f.windowMs : -Infinity
  const out: StreamEvent[] = []
  for (const e of events) {
    if (e.ts >= from && matches(f, e.service, e.level)) out.push(e)
  }
  return out
}

export function filterBuckets(buckets: Bucket[], f: Filters, now: number) {
  const from = f.windowMs > 0 ? Math.floor((now - f.windowMs) / 1000) * 1000 : -Infinity
  return buckets
    .filter((b) => b.t >= from)
    .map((b) => ({ t: b.t, cells: b.cells.filter((c) => matches(f, c.service, c.level)) }))
}

function sumCells(cells: Cell[]) {
  let count = 0
  let sum = 0
  let errors = 0
  let warnings = 0
  for (const c of cells) {
    count += c.count
    sum += c.sum
    if (c.level === 'error') errors += c.count
    else if (c.level === 'warn') warnings += c.count
  }
  return { count, sum, errors, warnings }
}

export function toSeries(buckets: Bucket[]): SeriesPoint[] {
  const out: SeriesPoint[] = []
  for (const b of buckets) {
    const s = sumCells(b.cells)
    if (s.count) out.push({
        t: b.t,
        avg: s.sum / s.count,
        errors: s.errors,
        warnings: s.warnings,
        count: s.count,
      })
  }
  return out
}

export function computeKpis(
  series: SeriesPoint[],
  recent: StreamEvent[],
  now: number,
  rateWindowMs = 10_000,
): Kpis {
  let total = 0
  let errors = 0
  let warnings = 0
  let latencySum = 0
  let inRate = 0
  const rateFrom = now - rateWindowMs

  for (const p of series) {
    total += p.count
    errors += p.errors
    warnings += p.warnings
    latencySum += p.avg * p.count
    if (p.t >= rateFrom) inRate += p.count
  }

  const latencies = recent.map((e) => e.latency).sort((a, b) => a - b)

  return {
    total,
    perSecond: inRate / (rateWindowMs / 1000),
    errors,
    warnings,
    avgLatency: total ? latencySum / total : 0,
    p95Latency: percentile(latencies, 95),
  }
}

export function listServices(events: StreamEvent[]) {
  const set = new Set<string>()
  for (const e of events) set.add(e.service)
  return [...set].sort()
}
