import { readNumberEnv } from './utils/helpers'

const env = import.meta.env

function readUrl(raw: string | undefined) {
  if (!raw) return undefined
  try {
    const u = new URL(raw)
    if (u.protocol !== 'ws:' && u.protocol !== 'wss:') return undefined
    if (u.username || u.password || u.search) return undefined
    return u.toString()
  } catch {
    return undefined
  }
}

export const BUFFER_SIZES = [250, 500, 1000, 2000, 5000] as const
export const FLUSH_INTERVALS = [100, 250, 500, 1000] as const

export const config = {
  streamUrl: readUrl(env.VITE_STREAM_URL),
  bufferSize: readNumberEnv(env.VITE_BUFFER_SIZE, 500, 100, 20000),
  flushMs: readNumberEnv(env.VITE_FLUSH_MS, 250, 50, 2000),
  mockRate: readNumberEnv(env.VITE_MOCK_RATE, 40, 1, 5000),
  mockDrops: env.VITE_MOCK_DROPS !== 'off',
}
