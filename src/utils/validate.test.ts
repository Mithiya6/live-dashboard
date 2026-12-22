import { parseEvent, cleanText, MAX_MESSAGE_LENGTH } from './validate'

const now = 1_700_000_000_000
const good = { id: 'a1', ts: now, service: 'auth', level: 'info', latency: 42.37, message: 'ok' }

describe('parseEvent', () => {
  it('accepts a valid message from a string or object', () => {
    expect(parseEvent(JSON.stringify(good), now)).toEqual({ ...good, latency: 42.4 })
    expect(parseEvent(good, now)?.id).toBe('a1')
  })

  it('rejects malformed input', () => {
    expect(parseEvent('{not json', now)).toBeNull()
    expect(parseEvent('null', now)).toBeNull()
    expect(parseEvent('[1,2]', now)).toBeNull()
    expect(parseEvent(42, now)).toBeNull()
  })

  it('rejects wrong field types and values', () => {
    expect(parseEvent({ ...good, level: 'panic' }, now)).toBeNull()
    expect(parseEvent({ ...good, latency: -1 }, now)).toBeNull()
    expect(parseEvent({ ...good, latency: 'fast' }, now)).toBeNull()
    expect(parseEvent({ ...good, ts: now + 3_600_000 }, now)).toBeNull()
    expect(parseEvent({ ...good, ts: now - 301_000 }, now)).toBeNull()
    expect(parseEvent({ ...good, ts: 0 }, now)).toBeNull()
    expect(parseEvent({ ...good, id: '<b>' }, now)).toBeNull()
    expect(parseEvent({ ...good, service: '<script>' }, now)).toBeNull()
  })

  it('rejects oversized payloads before parsing', () => {
    const big = JSON.stringify({ ...good, message: 'x'.repeat(MAX_MESSAGE_LENGTH) })
    expect(parseEvent(big, now)).toBeNull()
  })

  it('keeps markup as plain text but strips control and bidi characters', () => {
    const ev = parseEvent({ ...good, message: '<img src=x onerror=alert(1)>\u202e\u0007' }, now)
    expect(ev?.message).toBe('<img src=x onerror=alert(1)>')
  })

  it('caps long strings', () => {
    const ev = parseEvent({ ...good, message: 'a'.repeat(1000) }, now)
    expect(ev?.message).toHaveLength(160)
  })

  it('rejects each missing field', () => {
    for (const key of Object.keys(good)) {
      const copy: Record<string, unknown> = { ...good }
      delete copy[key]
      if (key === 'message') expect(parseEvent(copy, now)?.message).toBe('')
      else expect(parseEvent(copy, now)).toBeNull()
    }
  })

  it('rejects non-finite numbers', () => {
    expect(parseEvent({ ...good, latency: NaN }, now)).toBeNull()
    expect(parseEvent({ ...good, latency: Infinity }, now)).toBeNull()
    expect(parseEvent({ ...good, ts: Number.NaN }, now)).toBeNull()
  })

  it('never throws on hostile input', () => {
    const inputs: unknown[] = [undefined, null, '', '"', '{}', Symbol('x'), () => 1, new Date(), []]
    for (const input of inputs) expect(() => parseEvent(input, now)).not.toThrow()
  })

  it('ignores extra fields', () => {
    const ev = parseEvent({ ...good, __proto__: { polluted: true }, extra: 1 }, now)
    expect(ev && Object.keys(ev).sort()).toEqual(['id', 'latency', 'level', 'message', 'service', 'ts'])
  })
})

describe('cleanText', () => {
  it('truncates and handles non-strings', () => {
    expect(cleanText('abcdef', 3)).toBe('abc')
    expect(cleanText(undefined)).toBe('')
  })
})
