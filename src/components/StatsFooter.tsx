import { memo } from 'react'
import type { StreamStats } from '../types/event'

interface Props {
  stats: StreamStats
  buffered: number
  bufferSize: number
  flushMs: number
}

export const StatsFooter = memo(function StatsFooter({ stats, buffered, bufferSize, flushMs }: Props) {
  return (
    <footer className="footer muted">
      <span>
        Buffer {buffered.toLocaleString()} / {bufferSize.toLocaleString()}
      </span>
      <span>Received {stats.received.toLocaleString()}</span>
      <span>Rejected {stats.invalid.toLocaleString()}</span>
      <span>Duplicates {stats.duplicates.toLocaleString()}</span>
      <span>Dropped (backpressure) {stats.dropped.toLocaleString()}</span>
      <span>UI refresh every {flushMs} ms</span>
    </footer>
  )
})
