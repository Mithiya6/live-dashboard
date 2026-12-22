const SERVICES = ['auth', 'billing', 'search', 'gateway', 'orders', 'inventory']
const MESSAGES = {
  info: ['request ok', 'cache hit', 'job finished', 'health check passed', 'token refreshed'],
  warn: ['slow upstream', 'retrying request', 'queue depth high', 'cache miss spike'],
  error: ['upstream timeout', 'db connection refused', '5xx from dependency', 'circuit open'],
}
const NASTY = [
  '<img src=x onerror=alert(1)>',
  '<script>alert("xss")</script>',
  'javascript:alert(1)',
  '\u202eevil\u202c text',
]

export interface MockOptions {
  rate: number
  drops: boolean
  onMessage: (raw: string) => void
  onDrop: () => void
}

let seq = 0

function pick<T>(arr: readonly T[]) {
  return arr[Math.floor(Math.random() * arr.length)]
}

function makeMessage(t: number) {
  const roll = Math.random()
  if (roll < 0.01) return '{"id": broken json'
  if (roll < 0.02) return JSON.stringify({ id: 'x', level: 'panic' })

  const level = roll < 0.8 ? 'info' : roll < 0.94 ? 'warn' : 'error'
  const wave = 60 + 40 * Math.sin(t / 8000)
  const latency = Math.max(1, wave + (level === 'error' ? 300 : 0) + Math.random() * 60)
  const message = Math.random() < 0.01 ? pick(NASTY) : pick(MESSAGES[level])

  return JSON.stringify({
    id: `m${++seq}`,
    ts: Date.now(),
    service: pick(SERVICES),
    level,
    latency,
    message,
  })
}

const DROP_MIN_MS = 25_000
const DROP_MAX_MS = 50_000

export function startMockSource({ rate, drops, onMessage, onDrop }: MockOptions) {
  const tickMs = 50
  let carry = 0
  let elapsed = 0
  const dropAfter = drops ? DROP_MIN_MS + Math.random() * (DROP_MAX_MS - DROP_MIN_MS) : Infinity

  const timer = setInterval(() => {
    elapsed += tickMs
    if (elapsed >= dropAfter) {
      clearInterval(timer)
      onDrop()
      return
    }
    carry += (rate * tickMs) / 1000
    const n = Math.floor(carry)
    carry -= n
    const now = Date.now()
    for (let i = 0; i < n; i++) onMessage(makeMessage(now))
  }, tickMs)

  return () => clearInterval(timer)
}
