import { memo, useEffect, useState } from 'react'
import type { ConnectionStatus } from '../types/event'

interface Props {
  status: ConnectionStatus
  source: 'websocket' | 'simulated'
  onPause: () => void
  onResume: () => void
  onRetry: () => void
}

function useCountdown(ms: number | null) {
  const [left, setLeft] = useState<number | null>(null)

  useEffect(() => {
    if (ms == null) {
      setLeft(null)
      return
    }
    const end = Date.now() + ms
    setLeft(Math.ceil(ms / 1000))
    const id = setInterval(() => {
      setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000)))
    }, 250)
    return () => clearInterval(id)
  }, [ms])

  return left
}

function describe(status: ConnectionStatus, secondsLeft: number | null): string {
  switch (status.kind) {
    case 'connecting':
      return 'Connecting'
    case 'live':
      return 'Live'
    case 'paused':
      return 'Paused'
    case 'reconnecting':
      return secondsLeft == null
        ? `Reconnecting (attempt ${status.attempt})`
        : `Reconnecting (attempt ${status.attempt}) in ${secondsLeft}s`
    case 'error':
      return 'Disconnected'
    default: {
      const unreachable: never = status
      return unreachable
    }
  }
}

export const ConnectionBar = memo(function ConnectionBar({
  status,
  source,
  onPause,
  onResume,
  onRetry,
}: Props) {
  const retryMs = status.kind === 'reconnecting' ? status.nextRetryMs : null
  const left = useCountdown(retryMs)
  const canToggle = status.kind === 'live' || status.kind === 'paused'

  return (
    <header className="topbar">
      <div className="brand">
        <h1>Live Monitor</h1>
        <span className="muted">{source === 'websocket' ? 'WebSocket feed' : 'Simulated feed'}</span>
      </div>

      <div className="topbar-right">
        <span className={`pill pill-${status.kind}`} role="status" aria-live="polite">
          <span className="dot" aria-hidden="true" />
          {describe(status, left)}
        </span>

        {status.kind === 'error' ? (
          <button className="btn" onClick={onRetry}>
            Retry now
          </button>
        ) : (
          <button
            className="btn btn-primary"
            onClick={status.kind === 'paused' ? onResume : onPause}
            disabled={!canToggle}
          >
            {status.kind === 'paused' ? 'Resume' : 'Pause'}
          </button>
        )}
      </div>
    </header>
  )
})
