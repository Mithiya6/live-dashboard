import type { ReactNode } from 'react'
import { Loading } from './Loading'

export type PanelState = 'loading' | 'empty' | 'ready'

interface Props {
  title: string
  label: string
  state: PanelState
  stale?: boolean
  emptyText: string
  extra?: ReactNode
  bodyHeight: number
  className?: string
  children: ReactNode
}

export function Panel({
  title,
  label,
  state,
  stale,
  emptyText,
  extra,
  bodyHeight,
  className = '',
  children,
}: Props) {
  return (
    <section className={`card ${className}`} aria-label={label} aria-busy={state === 'loading'}>
      <div className="card-head">
        <h2>
          {title}
          {stale && <span className="tag tag-stale">Stale</span>}
        </h2>
        {extra}
      </div>
      {state === 'loading' && (
        <div className="panel-state" style={{ height: bodyHeight }}>
          <Loading label="Waiting for data" />
        </div>
      )}
      {state === 'empty' && (
        <div className="panel-state" style={{ height: bodyHeight }}>
          <p className="empty">{emptyText}</p>
        </div>
      )}
      {state === 'ready' && children}
    </section>
  )
}
