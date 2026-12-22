export class RingBuffer<T> {
  private items: (T | undefined)[]
  private start = 0
  private count = 0

  private cap: number

  constructor(capacity: number) {
    this.cap = RingBuffer.check(capacity)
    this.items = new Array(capacity)
  }

  private static check(capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError('capacity must be a positive integer')
    }
    return capacity
  }

  get size() {
    return this.count
  }

  get capacity() {
    return this.cap
  }

  resize(capacity: number): T[] {
    const all = this.toArray()
    const keep = all.slice(-RingBuffer.check(capacity))
    this.cap = capacity
    this.clear()
    for (const item of keep) this.push(item)
    return all.slice(0, all.length - keep.length)
  }

  push(item: T): T | undefined {
    const idx = (this.start + this.count) % this.cap
    if (this.count < this.cap) {
      this.items[idx] = item
      this.count++
      return undefined
    }
    const evicted = this.items[this.start]
    this.items[this.start] = item
    this.start = (this.start + 1) % this.cap
    return evicted
  }

  toArray(): T[] {
    const out = new Array<T>(this.count)
    for (let i = 0; i < this.count; i++) {
      out[i] = this.items[(this.start + i) % this.cap] as T
    }
    return out
  }

  clear() {
    this.items = new Array(this.cap)
    this.start = 0
    this.count = 0
  }
}

export function backoffDelay(attempt: number, base = 500, max = 15000, random = Math.random) {
  const exp = Math.min(max, base * 2 ** Math.max(0, attempt))
  return Math.round(exp / 2 + random() * (exp / 2))
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

export function readNumberEnv(raw: string | undefined, fallback: number, min: number, max: number) {
  const n = Number(raw)
  if (!raw || !Number.isFinite(n)) return fallback
  return clamp(Math.round(n), min, max)
}

const timeFmt = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export function formatTime(ts: number) {
  return timeFmt.format(ts)
}

export function percentile(sorted: number[], p: number) {
  if (sorted.length === 0) return 0
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))
  return sorted[idx]
}
