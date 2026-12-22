import { memo, useLayoutEffect, useRef } from 'react'
import type { StreamEvent } from '../types/event'
import { formatTime } from '../utils/helpers'
import { useVirtualRows } from '../hooks/useVirtualRows'
import { Panel, type PanelState } from './Panel'

interface Props {
  events: StreamEvent[]
  loading: boolean
  stale: boolean
  emptyReason: 'none' | 'filtered'
  coverageMs: number | null
  height?: number
}

const EMPTY_TEXT = {
  none: 'No events received yet',
  filtered: 'No events match the current filters',
}

function newerThan(events: StreamEvent[], id: string | undefined) {
  if (!id) return 0
  for (let i = events.length - 1, n = 0; i >= 0; i--, n++) {
    if (events[i].id === id) return n
  }
  return 0
}

export const ROW_HEIGHT = 36

const Row = memo(function Row({ e, top }: { e: StreamEvent; top: number }) {
  return (
    <li className={`row row-${e.level}`} style={{ top, height: ROW_HEIGHT }}>
      <time dateTime={new Date(e.ts).toISOString()}>{formatTime(e.ts)}</time>
      <span className={`badge badge-${e.level}`}>{e.level}</span>
      <span className="svc">{e.service}</span>
      <span className="msg" title={e.message}>
        {e.message || '—'}
      </span>
      <span className="lat">{Math.round(e.latency)} ms</span>
    </li>
  )
})

function VirtualList({ events, height }: { events: StreamEvent[]; height: number }) {
  const { ref, onScroll, start, end, totalHeight } = useVirtualRows(events.length, ROW_HEIGHT)
  const count = events.length
  const newestId = useRef<string | undefined>(undefined)

  useLayoutEffect(() => {
    const el = ref.current
    const added = newerThan(events, newestId.current)
    newestId.current = events[events.length - 1]?.id
    if (el && el.scrollTop > 0 && added > 0) el.scrollTop += added * ROW_HEIGHT
  }, [events, ref])

  const rows: { e: StreamEvent; top: number }[] = []
  for (let i = start; i < end; i++) rows.push({ e: events[count - 1 - i], top: i * ROW_HEIGHT })

  return (
    <>
      <div className="list-head" aria-hidden="true">
        <span>Time</span>
        <span>Level</span>
        <span className="svc">Service</span>
        <span>Message</span>
        <span className="lat">Latency</span>
      </div>
      <div
        ref={ref}
        className="list-scroll"
        style={{ height }}
        onScroll={onScroll}
        tabIndex={0}
        aria-label="Events, newest first"
      >
        <ul className="list-spacer" style={{ height: totalHeight }}>
          {rows.map(({ e, top }) => (
            <Row key={e.id} e={e} top={top} />
          ))}
        </ul>
      </div>
    </>
  )
}

export const EventsList = memo(function EventsList({
  events,
  loading,
  stale,
  emptyReason,
  coverageMs,
  height = 420,
}: Props) {
  const state: PanelState = loading ? 'loading' : events.length === 0 ? 'empty' : 'ready'
  const shown = `${events.length.toLocaleString()} shown`

  return (
    <Panel
      title="Recent events"
      label="Recent events"
      className="list-card"
      state={state}
      stale={stale}
      bodyHeight={height}
      emptyText={EMPTY_TEXT[emptyReason]}
      extra={
        coverageMs == null ? (
          <span className="muted">{shown}</span>
        ) : (
          <span className="muted coverage" title="Increase the buffer size to keep more events">
            {shown} · buffer holds the last {Math.max(1, Math.round(coverageMs / 1000))}s, totals
            above cover the whole window
          </span>
        )
      }
    >
      <VirtualList events={events} height={height} />
    </Panel>
  )
})
