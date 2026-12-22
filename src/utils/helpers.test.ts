import { RingBuffer, backoffDelay, readNumberEnv } from './helpers'

describe('RingBuffer', () => {
  it('keeps only the newest items in order', () => {
    const rb = new RingBuffer<number>(3)
    expect(rb.push(1)).toBeUndefined()
    rb.push(2)
    rb.push(3)
    expect(rb.push(4)).toBe(1)
    rb.push(5)
    expect(rb.toArray()).toEqual([3, 4, 5])
    expect(rb.size).toBe(3)
  })

  it('stays bounded under a flood', () => {
    const rb = new RingBuffer<number>(100)
    for (let i = 0; i < 100_000; i++) rb.push(i)
    expect(rb.size).toBe(100)
    expect(rb.toArray()[0]).toBe(99_900)
  })

  it('holds its cap over 1000 pushes', () => {
    const rb = new RingBuffer<number>(500)
    for (let i = 0; i < 1000; i++) rb.push(i)
    expect(rb.size).toBe(500)
    expect(rb.toArray()[0]).toBe(500)
    expect(rb.toArray()[499]).toBe(999)
  })

  it('keeps only the newest items from a single burst bigger than the cap', () => {
    const rb = new RingBuffer<number>(10)
    const burst = Array.from({ length: 2500 }, (_, i) => i)
    burst.forEach((n) => rb.push(n))
    expect(rb.toArray()).toEqual(burst.slice(-10))
  })

  it('resizes, keeping the newest items and returning the dropped ones', () => {
    const rb = new RingBuffer<number>(5)
    ;[1, 2, 3, 4, 5].forEach((n) => rb.push(n))
    expect(rb.resize(3)).toEqual([1, 2])
    expect(rb.toArray()).toEqual([3, 4, 5])
    rb.resize(6)
    rb.push(6)
    expect(rb.toArray()).toEqual([3, 4, 5, 6])
    expect(rb.capacity).toBe(6)
  })

  it('rejects bad capacity', () => {
    expect(() => new RingBuffer(0)).toThrow()
  })
})

describe('backoffDelay', () => {
  it('grows exponentially and caps', () => {
    const r = () => 1
    expect(backoffDelay(0, 500, 15000, r)).toBe(500)
    expect(backoffDelay(3, 500, 15000, r)).toBe(4000)
    expect(backoffDelay(20, 500, 15000, r)).toBe(15000)
  })

  it('applies jitter within half to full range', () => {
    expect(backoffDelay(2, 500, 15000, () => 0)).toBe(1000)
  })
})

describe('readNumberEnv', () => {
  it('falls back and clamps', () => {
    expect(readNumberEnv(undefined, 5, 1, 10)).toBe(5)
    expect(readNumberEnv('abc', 5, 1, 10)).toBe(5)
    expect(readNumberEnv('999', 5, 1, 10)).toBe(10)
  })
})
