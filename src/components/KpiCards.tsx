import { memo } from 'react'
import type { Kpis } from '../utils/metrics'

interface Props {
  kpis: Kpis
  loading: boolean
}

interface CardProps {
  label: string
  value: string
  tone?: 'warn' | 'error'
}

function Card({ label, value, tone }: CardProps) {
  return (
    <div className={`card kpi${tone ? ` kpi-${tone}` : ''}`}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
    </div>
  )
}

const num = new Intl.NumberFormat()

const LABELS = ['Events', 'Rate', 'Errors', 'Warnings', 'Avg latency', 'p95 latency']

function sameKpis(a: Props, b: Props) {
  if (a.loading !== b.loading) return false
  const x = a.kpis
  const y = b.kpis
  return (
    x.total === y.total &&
    x.errors === y.errors &&
    x.warnings === y.warnings &&
    x.perSecond === y.perSecond &&
    Math.round(x.avgLatency) === Math.round(y.avgLatency) &&
    Math.round(x.p95Latency) === Math.round(y.p95Latency)
  )
}

export const KpiCards = memo(function KpiCards({ kpis, loading }: Props) {
  const errRate = kpis.total ? (kpis.errors / kpis.total) * 100 : 0

  if (loading) {
    return (
      <section className="kpis" aria-label="Key metrics" aria-busy="true">
        {LABELS.map((label) => (
          <Card key={label} label={label} value="—" />
        ))}
      </section>
    )
  }

  return (
    <section className="kpis" aria-label="Key metrics">
      <Card label="Events" value={num.format(kpis.total)} />
      <Card label="Rate" value={`${kpis.perSecond.toFixed(1)}/s`} />
      <Card
        label="Errors"
        value={`${num.format(kpis.errors)} (${errRate.toFixed(1)}%)`}
        tone={kpis.errors ? 'error' : undefined}
      />
      <Card label="Warnings" value={num.format(kpis.warnings)} tone={kpis.warnings ? 'warn' : undefined} />
      <Card label="Avg latency" value={`${kpis.avgLatency.toFixed(0)} ms`} />
      <Card label="p95 latency" value={`${kpis.p95Latency.toFixed(0)} ms`} />
    </section>
  )
}, sameKpis)
