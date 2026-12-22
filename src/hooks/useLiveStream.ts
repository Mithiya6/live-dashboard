import { useCallback, useEffect, useRef, useState } from 'react'
import { StreamClient, type ClientState } from '../services/streamClient'
import { getStreamToken } from '../services/session'
import { RingBuffer } from '../utils/helpers'
import { SecondBuckets, type Bucket } from '../utils/buckets'
import { parseEvent } from '../utils/validate'
import type { ConnectionStatus, StreamEvent, StreamStats } from '../types/event'

export interface LiveStreamOptions {
  url?: string
  bufferSize: number
  flushMs: number
  rate: number
  drops: boolean
}

export interface Snapshot {
  events: StreamEvent[]
  buckets: Bucket[]
  at: number
  stats: StreamStats
}

const EMPTY_STATS: StreamStats = { received: 0, dropped: 0, invalid: 0, duplicates: 0 }
const EMPTY: Snapshot = { events: [], buckets: [], at: 0, stats: EMPTY_STATS }

export const PENDING_CAP = 10_000

export const CONNECTION_ERROR = 'Connection lost. Automatic retries stopped.'

export function toStatus(state: ClientState, paused: boolean): ConnectionStatus {
  switch (state.kind) {
    case 'connecting':
    case 'closed':
      return { kind: 'connecting' }
    case 'open':
      return paused ? { kind: 'paused' } : { kind: 'live' }
    case 'reconnecting':
      return { kind: 'reconnecting', attempt: state.attempt, nextRetryMs: state.nextRetryMs }
    case 'failed':
      return { kind: 'error', message: CONNECTION_ERROR }
    default: {
      const unreachable: never = state
      return unreachable
    }
  }
}

function useConst<T>(make: () => T): T {
  const [value] = useState(make)
  return value
}

export function useLiveStream({ url, bufferSize, flushMs, rate, drops }: LiveStreamOptions) {
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY)
  const [clientState, setClientState] = useState<ClientState>({ kind: 'connecting' })
  const [paused, setPaused] = useState(false)
  const [hasData, setHasData] = useState(false)

  const pending = useRef<StreamEvent[]>([])
  const buffer = useConst(() => new RingBuffer<StreamEvent>(bufferSize))
  const seen = useConst(() => new Set<string>())
  const buckets = useConst(() => new SecondBuckets())
  const stats = useRef<StreamStats>({ ...EMPTY_STATS })
  const pausedRef = useRef(false)
  const lastCommit = useRef(0)
  const client = useRef<StreamClient | null>(null)
  const commit = useRef(() => {})

  useEffect(() => {
    if (buffer.capacity === bufferSize) return
    for (const e of buffer.resize(bufferSize)) seen.delete(e.id)
    lastCommit.current = 0
  }, [buffer, seen, bufferSize])

  useEffect(() => {
    const c = new StreamClient({
      url,
      getToken: getStreamToken,
      mockRate: rate,
      mockDrops: drops,
      onState: setClientState,
      onMessage: (raw) => {
        stats.current.received++
        if (pending.current.length >= PENDING_CAP) {
          stats.current.dropped++
          return
        }
        const ev = parseEvent(raw)
        if (!ev) {
          stats.current.invalid++
          return
        }
        pending.current.push(ev)
      },
    })
    client.current = c
    c.connect()
    return () => {
      c.close()
      client.current = null
    }
  }, [url, drops])

  useEffect(() => {
    client.current?.setMockRate(rate)
  }, [rate])

  useEffect(() => {
    const publish = () => {
      lastCommit.current = Date.now()
      setSnapshot({
        events: buffer.toArray(),
        buckets: buckets.snapshot(),
        at: lastCommit.current,
        stats: { ...stats.current },
      })
      if (buffer.size > 0) setHasData(true)
    }
    commit.current = publish

    const id = setInterval(() => {
      const batch = pending.current
      pending.current = []
      for (const ev of batch) {
        if (seen.has(ev.id)) {
          stats.current.duplicates++
          continue
        }
        seen.add(ev.id)
        const evicted = buffer.push(ev)
        if (evicted) seen.delete(evicted.id)
        buckets.add(ev)
      }

      if (pausedRef.current) return
      if (batch.length === 0 && Date.now() - lastCommit.current < 1000) return
      publish()
    }, flushMs)
    return () => clearInterval(id)
  }, [flushMs, buffer, seen, buckets])

  const pause = useCallback(() => {
    pausedRef.current = true
    setPaused(true)
  }, [])

  const resume = useCallback(() => {
    pausedRef.current = false
    setPaused(false)
    commit.current()
  }, [])

  const retry = useCallback(() => client.current?.retryNow(), [])

  const clear = useCallback(() => {
    pending.current = []
    buffer.clear()
    seen.clear()
    buckets.clear()
    stats.current = { ...EMPTY_STATS }
    setSnapshot({ ...EMPTY, at: Date.now() })
    setHasData(false)
  }, [buffer, seen, buckets])

  return {
    snapshot,
    status: toStatus(clientState, paused),
    paused,
    hasData,
    pause,
    resume,
    retry,
    clear,
  }
}
