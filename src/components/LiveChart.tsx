import { memo, useEffect, useRef, useState } from 'react'
import type { SeriesPoint } from '../utils/metrics'
import { Panel, type PanelState } from './Panel'

interface Props {
  points: SeriesPoint[]
  loading: boolean
  stale: boolean
  height?: number
}

const PAD = { top: 12, right: 12, bottom: 22, left: 40 }

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  return [ref, width] as const
}

function niceMax(v: number) {
  if (v <= 0) return 100
  const mag = 10 ** Math.floor(Math.log10(v))
  return Math.ceil(v / mag) * mag
}

function draw(ctx: CanvasRenderingContext2D, w: number, h: number, points: SeriesPoint[]) {
  ctx.clearRect(0, 0, w, h)
  const styles = getComputedStyle(ctx.canvas)
  const grid = styles.getPropertyValue('--chart-grid').trim() || '#e5e7eb'
  const text = styles.getPropertyValue('--chart-text').trim() || '#6b7280'
  const line = styles.getPropertyValue('--chart-line').trim() || '#2563eb'
  const bad = styles.getPropertyValue('--chart-error').trim() || '#dc2626'

  const iw = w - PAD.left - PAD.right
  const ih = h - PAD.top - PAD.bottom
  let peak = 0
  let peakErr = 0
  for (const p of points) {
    if (p.avg > peak) peak = p.avg
    if (p.errors > peakErr) peakErr = p.errors
  }
  const yMax = niceMax(peak * 1.1)

  ctx.font = '11px system-ui, sans-serif'
  ctx.fillStyle = text
  ctx.strokeStyle = grid
  ctx.lineWidth = 1
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (let i = 0; i <= 4; i++) {
    const y = PAD.top + (ih * i) / 4
    ctx.beginPath()
    ctx.moveTo(PAD.left, Math.round(y) + 0.5)
    ctx.lineTo(w - PAD.right, Math.round(y) + 0.5)
    ctx.stroke()
    ctx.fillText(String(Math.round(yMax - (yMax * i) / 4)), PAD.left - 6, y)
  }

  if (points.length < 2) return

  const t0 = points[0].t
  const span = Math.max(1, points[points.length - 1].t - t0)
  const x = (t: number) => PAD.left + ((t - t0) / span) * iw
  const y = (v: number) => PAD.top + ih - (v / yMax) * ih

  ctx.save()
  ctx.beginPath()
  ctx.rect(PAD.left, PAD.top, iw, ih)
  ctx.clip()

  if (peakErr > 0) {
    const bw = Math.max(1, iw / points.length - 1)
    ctx.fillStyle = bad
    ctx.globalAlpha = 0.35
    for (const p of points) {
      if (!p.errors) continue
      const bh = (p.errors / peakErr) * ih * 0.3
      ctx.fillRect(x(p.t) - bw / 2, PAD.top + ih - bh, bw, bh)
    }
    ctx.globalAlpha = 1
  }

  ctx.strokeStyle = line
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.beginPath()
  points.forEach((p, i) => {
    if (i === 0) ctx.moveTo(x(p.t), y(p.avg))
    else ctx.lineTo(x(p.t), y(p.avg))
  })
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = text
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const secs = Math.round(span / 1000)
  ctx.fillText(`-${secs}s`, PAD.left + 12, h - PAD.bottom + 6)
  ctx.fillText('now', w - PAD.right - 12, h - PAD.bottom + 6)
}

function ChartCanvas({ points, height }: { points: SeriesPoint[]; height: number }) {
  const [wrapRef, width] = useWidth<HTMLDivElement>()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const frame = useRef(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || width === 0) return
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => {
      const dpr = window.devicePixelRatio || 1
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr
        canvas.height = height * dpr
      }
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      draw(ctx, width, height, points)
    })
    return () => cancelAnimationFrame(frame.current)
  }, [points, width, height])

  const last = points[points.length - 1]

  return (
    <div ref={wrapRef} className="chart-wrap" style={{ height }}>
      <canvas
        ref={canvasRef}
        style={{ width, height }}
        role="img"
        aria-label={`Latest average latency ${Math.round(last?.avg ?? 0)} milliseconds`}
      />
    </div>
  )
}

export const LiveChart = memo(function LiveChart({ points, loading, stale, height = 240 }: Props) {
  const state: PanelState = loading ? 'loading' : points.length < 2 ? 'empty' : 'ready'

  return (
    <Panel
      title="Latency (avg per second)"
      label="Latency over time"
      className="chart-card"
      state={state}
      stale={stale}
      bodyHeight={height}
      emptyText="Not enough data in this window for these filters"
      extra={
        <span className="legend">
          <i className="sw sw-line" /> avg ms <i className="sw sw-err" /> errors
        </span>
      }
    >
      <ChartCanvas points={points} height={height} />
    </Panel>
  )
})
