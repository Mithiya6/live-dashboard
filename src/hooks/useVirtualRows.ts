import { useCallback, useEffect, useRef, useState, type UIEvent } from 'react'

export function visibleRange(
  scrollTop: number,
  viewport: number,
  rowHeight: number,
  count: number,
  overscan = 6,
) {
  const first = Math.floor(scrollTop / rowHeight)
  const visible = Math.ceil(viewport / rowHeight)
  const start = Math.max(0, first - overscan)
  const end = Math.min(count, first + visible + overscan)
  return { start, end }
}

export function useVirtualRows(count: number, rowHeight: number, overscan = 6) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrollTop, setScrollTop] = useState(0)
  const [viewport, setViewport] = useState(rowHeight * 12)
  const frame = useRef(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    setViewport(el.clientHeight || rowHeight * 12)
    const ro = new ResizeObserver(([entry]) => setViewport(entry.contentRect.height))
    ro.observe(el)
    return () => {
      ro.disconnect()
      cancelAnimationFrame(frame.current)
    }
  }, [rowHeight])

  const onScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => setScrollTop(top))
  }, [])

  const { start, end } = visibleRange(scrollTop, viewport, rowHeight, count, overscan)

  return { ref, onScroll, start, end, totalHeight: count * rowHeight }
}
