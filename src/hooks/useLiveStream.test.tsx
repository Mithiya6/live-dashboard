import { act, renderHook } from '@testing-library/react'
import { useLiveStream, toStatus, CONNECTION_ERROR } from './useLiveStream'

const opts = { bufferSize: 100, flushMs: 250, rate: 200, drops: false }

describe('useLiveStream with the mock feed', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('goes live, batches events and stays within the buffer cap', () => {
    const { result } = renderHook(() => useLiveStream(opts))
    expect(result.current.status.kind).toBe('connecting')

    act(() => vi.advanceTimersByTime(3000))
    expect(result.current.status.kind).toBe('live')
    expect(result.current.hasData).toBe(true)
    expect(result.current.snapshot.events.length).toBe(100)
    expect(result.current.snapshot.stats.received).toBeGreaterThan(100)
  })

  it('freezes the snapshot while paused and catches up on resume', () => {
    const { result } = renderHook(() => useLiveStream(opts))
    act(() => vi.advanceTimersByTime(1000))

    act(() => result.current.pause())
    const frozen = result.current.snapshot
    act(() => vi.advanceTimersByTime(2000))
    expect(result.current.status.kind).toBe('paused')
    expect(result.current.snapshot).toBe(frozen)

    act(() => result.current.resume())
    expect(result.current.snapshot).not.toBe(frozen)
    expect(result.current.snapshot.stats.received).toBeGreaterThan(frozen.stats.received)
  })

  it('clear empties everything', () => {
    const { result } = renderHook(() => useLiveStream(opts))
    act(() => vi.advanceTimersByTime(1000))
    act(() => result.current.clear())
    expect(result.current.snapshot.events).toHaveLength(0)
    expect(result.current.hasData).toBe(false)
  })
})
describe('toStatus', () => {
  it('maps client states to UI statuses', () => {
    expect(toStatus({ kind: 'connecting' }, false)).toEqual({ kind: 'connecting' })
    expect(toStatus({ kind: 'open' }, false)).toEqual({ kind: 'live' })
    expect(toStatus({ kind: 'open' }, true)).toEqual({ kind: 'paused' })
    expect(toStatus({ kind: 'reconnecting', attempt: 2, nextRetryMs: 900 }, false)).toEqual({
      kind: 'reconnecting',
      attempt: 2,
      nextRetryMs: 900,
    })
    expect(toStatus({ kind: 'failed' }, false)).toEqual({ kind: 'error', message: CONNECTION_ERROR })
  })

  it('reports reconnecting even while paused', () => {
    expect(toStatus({ kind: 'reconnecting', attempt: 1, nextRetryMs: 500 }, true).kind).toBe('reconnecting')
  })
})
