export type Level = 'info' | 'warn' | 'error'

export const LEVELS: readonly Level[] = ['info', 'warn', 'error']

export interface StreamEvent {
  id: string
  ts: number
  service: string
  level: Level
  latency: number
  message: string
}

export type ConnectionStatus =
  | { kind: 'connecting' }
  | { kind: 'live' }
  | { kind: 'paused' }
  | { kind: 'reconnecting'; attempt: number; nextRetryMs: number }
  | { kind: 'error'; message: string }

export type StatusKind = ConnectionStatus['kind']

export interface StreamStats {
  received: number
  dropped: number
  invalid: number
  duplicates: number
}
