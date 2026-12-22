import { backoffDelay } from '../utils/helpers'
import { startMockSource } from './mockSource'

export type ClientState =
  | { kind: 'connecting' }
  | { kind: 'open' }
  | { kind: 'reconnecting'; attempt: number; nextRetryMs: number }
  | { kind: 'failed' }
  | { kind: 'closed' }

export interface StreamClientOptions {
  url?: string
  getToken?: () => string | null
  mockRate?: number
  mockDrops?: boolean
  maxRetries?: number
  onMessage: (raw: unknown) => void
  onState: (state: ClientState) => void
}

export class StreamClient {
  private ws: WebSocket | null = null
  private stopMock: (() => void) | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  private attempt = 0
  private closedByUser = false

  constructor(private opts: StreamClientOptions) {}

  connect() {
    this.closedByUser = false
    this.clearRetry()
    this.teardown()
    if (this.attempt === 0) this.opts.onState({ kind: 'connecting' })

    if (this.opts.url) this.openSocket(this.opts.url)
    else this.openMock()
  }

  close() {
    this.closedByUser = true
    this.clearRetry()
    this.teardown()
    this.opts.onState({ kind: 'closed' })
  }

  retryNow() {
    this.attempt = 0
    this.connect()
  }

  setMockRate(rate: number) {
    this.opts.mockRate = rate
    if (this.stopMock) this.openMock()
  }

  private openMock() {
    this.stopMock?.()
    const t = setTimeout(() => {
      if (this.closedByUser) return
      this.attempt = 0
      this.opts.onState({ kind: 'open' })
      this.stopMock = startMockSource({
        rate: this.opts.mockRate ?? 40,
        drops: this.opts.mockDrops ?? true,
        onMessage: (raw) => this.opts.onMessage(raw),
        onDrop: () => {
          this.stopMock = null
          this.scheduleRetry()
        },
      })
    }, 300)
    this.stopMock = () => clearTimeout(t)
  }

  private openSocket(url: string) {
    let ws: WebSocket
    try {
      ws = new WebSocket(url)
    } catch {
      this.scheduleRetry()
      return
    }
    this.ws = ws

    ws.onopen = () => {
      this.attempt = 0
      const token = this.opts.getToken?.()
      if (token) ws.send(JSON.stringify({ type: 'auth', token }))
      this.opts.onState({ kind: 'open' })
    }
    ws.onmessage = (e) => this.opts.onMessage(e.data)
    ws.onerror = () => {}
    ws.onclose = () => {
      if (this.ws !== ws) return
      this.ws = null
      if (!this.closedByUser) this.scheduleRetry()
    }
  }

  private scheduleRetry() {
    if (this.closedByUser) return
    const max = this.opts.maxRetries ?? 8
    if (this.attempt >= max) {
      this.opts.onState({ kind: 'failed' })
      return
    }
    const nextRetryMs = backoffDelay(this.attempt)
    this.attempt++
    this.opts.onState({ kind: 'reconnecting', attempt: this.attempt, nextRetryMs })
    this.retryTimer = setTimeout(() => this.connect(), nextRetryMs)
  }

  private clearRetry() {
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = null
  }

  private teardown() {
    this.stopMock?.()
    this.stopMock = null
    if (this.ws) {
      const ws = this.ws
      this.ws = null
      ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null
      ws.close()
    }
  }
}
