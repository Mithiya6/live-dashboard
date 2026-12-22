import { render, screen } from '@testing-library/react'
import { EventsList } from './EventsList'
import type { StreamEvent } from '../types/event'

class RO {
  observe() {}
  disconnect() {}
}

beforeAll(() => {
  globalThis.ResizeObserver = RO as unknown as typeof ResizeObserver
})

const make = (n: number): StreamEvent[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `e${i}`,
    ts: 1_700_000_000_000 + i,
    service: 'auth',
    level: 'info',
    latency: 10,
    message: `msg ${i}`,
  }))

const base = { loading: false, stale: false, emptyReason: 'filtered', coverageMs: null } as const

describe('EventsList', () => {
  it('tells an empty feed apart from a filter that matches nothing', () => {
    const { rerender } = render(<EventsList events={[]} {...base} />)
    expect(screen.getByText(/no events match/i)).toBeInTheDocument()
    rerender(<EventsList events={[]} {...base} emptyReason="none" />)
    expect(screen.getByText(/no events received yet/i)).toBeInTheDocument()
  })

  it('says when the buffer covers less than the selected window', () => {
    render(<EventsList events={make(3)} {...base} coverageMs={12_000} />)
    expect(screen.getByText(/buffer holds the last 12s/i)).toBeInTheDocument()
  })

  it('renders only a window of rows for a large list, newest first', () => {
    const { container } = render(<EventsList events={make(5000)} {...base} />)
    const rows = container.querySelectorAll('li')
    expect(rows.length).toBeLessThan(60)
    expect(rows[0]).toHaveTextContent('msg 4999')
  })

  it('renders markup from the stream as text', () => {
    const [e] = make(1)
    const evil = { ...e, message: '<img src=x onerror=alert(1)>' }
    const { container } = render(<EventsList events={[evil]} {...base} />)
    expect(container.querySelector('img')).toBeNull()
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
  })
})
