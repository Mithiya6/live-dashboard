import { LEVELS, type Level, type StreamEvent } from '../types/event'
import { HISTORY_MS } from './buckets'

export const MAX_MESSAGE_LENGTH = 4096
const MAX_TEXT = 160
const MAX_SERVICE = 32
const CLOCK_SKEW_MS = 60_000

const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g
const SERVICE_RE = /^[a-z0-9][a-z0-9._-]*$/i
const ID_RE = /^[\w-]{1,64}$/

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

export function cleanText(value: unknown, max = MAX_TEXT) {
  if (typeof value !== 'string') return ''
  return value.replace(CONTROL_CHARS, '').trim().slice(0, max)
}

function isLevel(v: unknown): v is Level {
  return typeof v === 'string' && (LEVELS as readonly string[]).includes(v)
}

export function parseEvent(raw: unknown, now = Date.now()): StreamEvent | null {
  let data: unknown = raw
  if (typeof raw === 'string') {
    if (raw.length > MAX_MESSAGE_LENGTH) return null
    try {
      data = JSON.parse(raw)
    } catch {
      return null
    }
  }
  if (!isRecord(data)) return null

  const { id, ts, service, level, latency, message } = data

  if (typeof id !== 'string' || !ID_RE.test(id)) return null
  if (typeof ts !== 'number' || !Number.isFinite(ts)) return null
  if (ts > now + CLOCK_SKEW_MS || ts < now - HISTORY_MS) return null
  if (!isLevel(level)) return null
  if (typeof latency !== 'number' || !Number.isFinite(latency) || latency < 0 || latency > 60_000) {
    return null
  }

  const svc = cleanText(service, MAX_SERVICE)
  if (!SERVICE_RE.test(svc)) return null

  return {
    id,
    ts: Math.round(ts),
    service: svc,
    level,
    latency: Math.round(latency * 10) / 10,
    message: cleanText(message),
  }
}
