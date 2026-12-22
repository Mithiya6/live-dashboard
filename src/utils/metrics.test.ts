import type { StreamEvent } from '../types/event'
import { SecondBuckets } from './buckets'
import { computeKpis, filterBuckets, filterEvents, toSeries, type Filters } from './metrics'

const ev = (i: number, over: Partial<StreamEvent> = {}): StreamEvent => ({
  id: `e${i}`,
  ts: 10_000 + i * 500,
  service: i % 2 ? 'auth' : 'search',
  level: 'info',
  latency: 100,
  message: '',
  ...over,
})

const all: Filters = { level: 'all', service: 'all', windowMs: 0 }

describe('metrics', () => {
  const events = [ev(0), ev(1, { level: 'error', latency: 300 }), ev(2, { level: 'warn' }), ev(3)]
  const now = 12_000

  const series = (f: Filters) => {
    const b = new SecondBuckets()
    events.forEach((e) => b.add(e))
    return toSeries(filterBuckets(b.snapshot(), f, now))
  }

  it('filters raw events by window, level and service', () => {
    expect(filterEvents(events, all, now)).toHaveLength(4)
    expect(filterEvents(events, { ...all, windowMs: 1000 }, now)).toHaveLength(2)
    expect(filterEvents(events, { ...all, level: 'error' }, now)).toHaveLength(1)
    expect(filterEvents(events, { ...all, service: 'auth' }, now)).toHaveLength(2)
  })

  it('buckets into per-second points', () => {
    const s = series(all)
    expect(s.map((p) => p.count)).toEqual([2, 2])
    expect(s[0].avg).toBe(200)
    expect(s[0].errors).toBe(1)
    expect(series({ ...all, level: 'error' }).map((p) => p.count)).toEqual([1])
  })

  it('computes kpis from the series and the raw sample', () => {
    const k = computeKpis(series(all), events, now)
    expect(k.total).toBe(4)
    expect(k.errors).toBe(1)
    expect(k.warnings).toBe(1)
    expect(k.avgLatency).toBe(150)
    expect(k.p95Latency).toBe(300)
  })

  it('handles an empty feed', () => {
    expect(computeKpis([], [], now)).toMatchObject({ total: 0, avgLatency: 0, p95Latency: 0, perSecond: 0 })
    expect(toSeries([])).toEqual([])
  })

  it('drops buckets older than the retention period', () => {
    const b = new SecondBuckets(5)
    b.add(ev(0, { ts: 0 }))
    b.add(ev(1, { ts: 10_000 }))
    expect(b.snapshot().map((x) => x.t)).toEqual([10_000])
  })
})

describe('SecondBuckets overflow', () => {
  it('folds extra service/level pairs into "other" instead of dropping them', () => {
    const b = new SecondBuckets()
    for (let i = 0; i < 100; i++) b.add(ev(i, { ts: 5000, service: `svc${i}` }))
    const [bucket] = b.snapshot()
    const total = bucket.cells.reduce((n, c) => n + c.count, 0)
    expect(total).toBe(100)
    expect(bucket.cells.find((c) => c.service === 'other')?.count).toBe(36)
  })
})
