import type { Level, StreamEvent } from '../types/event'

export interface Cell {
  service: string
  level: Level
  count: number
  sum: number
}

export interface Bucket {
  t: number
  cells: Cell[]
}

const MAX_CELLS = 64
export const HISTORY_MS = 300_000
export const OVERFLOW_SERVICE = 'other'

export class SecondBuckets {
  private map = new Map<number, Map<string, Cell>>()

  constructor(private keepMs = HISTORY_MS) {}

  add(e: StreamEvent) {
    const t = Math.floor(e.ts / 1000) * 1000
    let cells = this.map.get(t)
    if (!cells) {
      cells = new Map()
      this.map.set(t, cells)
      this.prune(t)
    }
    let service = e.service
    let cell = cells.get(`${service}|${e.level}`)
    if (!cell && cells.size >= MAX_CELLS) {
      service = OVERFLOW_SERVICE
      cell = cells.get(`${service}|${e.level}`)
    }
    if (!cell) {
      cell = { service, level: e.level, count: 0, sum: 0 }
      cells.set(`${service}|${e.level}`, cell)
    }
    cell.count++
    cell.sum += e.latency
  }

  snapshot(): Bucket[] {
    const out: Bucket[] = []
    for (const [t, cells] of this.map) {
      out.push({ t, cells: [...cells.values()].map((c) => ({ ...c })) })
    }
    return out.sort((a, b) => a.t - b.t)
  }

  clear() {
    this.map.clear()
  }

  private prune(latest: number) {
    const cutoff = latest - this.keepMs
    for (const t of this.map.keys()) {
      if (t < cutoff) this.map.delete(t)
    }
  }
}
