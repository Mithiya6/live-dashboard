import { StreamClient, type ClientState } from './streamClient'

class FakeSocket {
  static instances: FakeSocket[] = []
  onopen: (() => void) | null = null
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror: (() => void) | null = null
  onclose: (() => void) | null = null
  sent: string[] = []
  constructor(public url: string) {
    FakeSocket.instances.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close() {}
}

describe('StreamClient', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    FakeSocket.instances = []
    vi.stubGlobal('WebSocket', FakeSocket)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('reconnects with backoff and gives up after max retries', () => {
    const states: ClientState['kind'][] = []
    const c = new StreamClient({
      url: 'wss://example.test/stream',
      maxRetries: 2,
      onMessage: () => {},
      onState: (s) => states.push(s.kind),
    })
    c.connect()
    FakeSocket.instances[0].onclose?.()
    vi.advanceTimersByTime(20_000)
    FakeSocket.instances[1].onclose?.()
    vi.advanceTimersByTime(20_000)
    FakeSocket.instances[2].onclose?.()

    expect(FakeSocket.instances).toHaveLength(3)
    expect(states.at(-1)).toBe('failed')
    expect(states).toContain('reconnecting')
  })

  it('reports the attempt number and a capped delay', () => {
    const seen: ClientState[] = []
    const c = new StreamClient({
      url: 'wss://example.test/stream',
      maxRetries: 20,
      onMessage: () => {},
      onState: (s) => seen.push(s),
    })
    c.connect()
    for (let i = 0; i < 12; i++) {
      FakeSocket.instances.at(-1)!.onclose?.()
      vi.advanceTimersByTime(20_000)
    }
    const retries = seen.filter((s) => s.kind === 'reconnecting')
    expect(retries.map((s) => s.attempt)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1))
    expect(Math.max(...retries.map((s) => s.nextRetryMs))).toBeLessThanOrEqual(15_000)
    c.close()
  })

  it('sends the token after open instead of in the url', () => {
    const c = new StreamClient({
      url: 'wss://example.test/stream',
      getToken: () => 'secret-token',
      onMessage: () => {},
      onState: () => {},
    })
    c.connect()
    const ws = FakeSocket.instances[0]
    expect(ws.url).not.toContain('secret-token')
    ws.onopen?.()
    expect(ws.sent[0]).toContain('secret-token')
  })

  it('does not reconnect after an explicit close', () => {
    const c = new StreamClient({ url: 'wss://example.test', onMessage: () => {}, onState: () => {} })
    c.connect()
    c.close()
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.instances).toHaveLength(1)
  })
})
