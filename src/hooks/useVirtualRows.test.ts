import { visibleRange } from './useVirtualRows'

describe('visibleRange', () => {
  it('renders the viewport plus overscan', () => {
    expect(visibleRange(0, 360, 36, 10_000)).toEqual({ start: 0, end: 16 })
    expect(visibleRange(3600, 360, 36, 10_000)).toEqual({ start: 94, end: 116 })
  })

  it('clamps to the list length', () => {
    expect(visibleRange(0, 360, 36, 3)).toEqual({ start: 0, end: 3 })
    expect(visibleRange(0, 360, 36, 0)).toEqual({ start: 0, end: 0 })
  })
})
