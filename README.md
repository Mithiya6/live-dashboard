# Live Dashboard

Real-time monitoring dashboard built with React 19, TypeScript (strict) and Vite. No runtime dependencies other than React.

It shows KPI cards, a latency chart and a virtualized list of recent events, all fed from a live stream. By default the stream is simulated in the browser so it runs with no backend. Set `VITE_STREAM_URL` and it uses a WebSocket instead.

## Getting started

```bash
npm install
npm run dev
```

Open http://localhost:5173.

```bash
npm test           # vitest + testing library
npm run typecheck
npm run build
npm run preview    # serves the build with CSP headers
```

## Configuration

Copy `.env.example` to `.env.local`. Everything is optional.

| Variable | Default | What it does |
| --- | --- | --- |
| `VITE_STREAM_URL` | empty | `ws://` or `wss://` URL. Empty means simulated feed. |
| `VITE_BUFFER_SIZE` | 500 | Initial number of raw events kept in memory. |
| `VITE_FLUSH_MS` | 250 | Initial UI refresh interval. |
| `VITE_MOCK_RATE` | 40 | Initial messages/sec of the simulated feed. |
| `VITE_MOCK_DROPS` | on | Set to `off` to stop the simulated feed dropping the connection every 25 to 50 s. |

Buffer size, refresh interval and load can also be changed live from the controls bar.

A WebSocket server should send JSON like:

```json
{ "id": "abc123", "ts": 1734870000000, "service": "auth", "level": "info", "latency": 42.5, "message": "request ok" }
```

## Structure

```
src/
  components/
    ConnectionBar.tsx   status pill, pause/resume, retry
    Controls.tsx        filters and stream settings
    KpiCards.tsx
    LiveChart.tsx       canvas chart
    EventsList.tsx      virtualized list
    Panel.tsx           card with loading / empty / ready states
    Loading.tsx
    StatsFooter.tsx     buffer, received, rejected, dropped counters
  hooks/
    useLiveStream.ts    owns the client, batching, buffer, pause
    useVirtualRows.ts   windowing maths for the list
  services/
    streamClient.ts     the only code that touches the transport (WebSocket or mock)
    mockSource.ts       simulated feed, including bad messages and drops
    session.ts          in-memory token holder
  types/event.ts        event and connection status types
  utils/
    validate.ts         parseEvent
    helpers.ts          RingBuffer, backoff, formatting
    buckets.ts          per-second aggregation
    metrics.ts          filtering, series and KPI maths
  config.ts             reads and clamps env values
```

Data flows one way: `StreamClient` → `useLiveStream` → `App` (derives filtered data with `useMemo`) → presentational components via props. No component imports the client.

## Performance

| Technique | Where | Effect |
| --- | --- | --- |
| Batching | `useLiveStream` | Messages go into a `useRef` queue, which doesn't render. A timer drains it every `flushMs` and does one `setState`. Renders per second = 1000 / flushMs, whatever the message rate. |
| Bounded raw buffer | `RingBuffer` | Fixed capacity (default 500), O(1) push, oldest evicted. Memory stays flat. |
| Bounded pending queue | `PENDING_CAP` in `useLiveStream` | At most 10,000 messages between flushes; extra ones are dropped and counted. The queue is drained even while paused, so pausing can't build it up. |
| Per-second aggregation | `SecondBuckets` | Each event is also added to a per-second bucket (by service and level, 5 minutes kept). Chart, totals and rate use these, so they stay correct when the raw buffer only covers a second of data. Past 64 service/level pairs in one second, extra services are folded into an `other` cell so totals are never under-counted. |
| Virtualized list | `useVirtualRows`, `EventsList` | Only rows in the viewport plus 6 overscan each side are rendered, absolutely positioned inside a spacer of `count * 36px`. About 20 DOM rows for any list length. Scroll is throttled to animation frames. |
| Stable keys | `EventsList` | Rows keyed by event id. Ids are de-duplicated on arrival so keys are unique. |
| Memoization | all widgets | `React.memo` on every widget and on rows; handlers from the hook and App are `useCallback`; `KpiCards` has a comparator so it only re-renders when a shown value changes. |
| Derived state | `App` | One source array; filtering, series and KPIs are `useMemo` over it. No filtered copy in state. |
| Canvas chart | `LiveChart` | One canvas draw per update in `requestAnimationFrame` instead of hundreds of SVG nodes. No chart library, so nothing to justify in the bundle. |

To see it: set load to 3000 msg/s, open React DevTools Profiler with "highlight updates" on and record a few seconds. You get one commit per refresh interval, and the header and controls don't highlight while data flows.

## Security

- `parseEvent(raw: unknown)` runs on every message before it is queued. It rejects strings longer than 4096 characters before `JSON.parse`, requires an object, checks every field's type, uses an allow-list for `level`, requires `Number.isFinite` and a range for numbers, rejects timestamps more than a minute in the future or older than the 5 minute history, restricts `id` and `service` to safe characters, strips control and bidi characters and caps text at 160 chars. It builds a new object, so extra fields (including `__proto__`) are dropped. It returns `null` and never throws. Rejected messages are counted in the footer, separately from duplicate ids.
- No `dangerouslySetInnerHTML` anywhere. Stream text is rendered as React text children, so it's escaped. The mock feed sends XSS payloads on purpose to show this.
- No keys or tokens in code or env. `StreamClient` takes a `getToken` callback, calls it when the socket opens, keeps the result in a local const and sends it as the first message. Never in the URL, never logged, never stored. `VITE_STREAM_URL` is refused if it contains credentials or a query string.
- Error text shown to the user is a fixed string. Socket errors are swallowed; nothing is written to the console.
- Reconnects use capped backoff and stop after 8 attempts, then wait for the user to press Retry. All buffers are bounded.
- `npm run preview` sends a strict Content-Security-Policy. It isn't in `index.html` because the Vite dev server needs inline scripts.

## Edge cases covered

- **Empty feed:** every panel shows a loading state until the first data arrives.
- **Filter matches nothing:** the chart and list show an empty message (different wording from an empty feed), and the KPIs show zeros.
- **Buffer shorter than the window:** the list header says how many seconds the buffer actually holds, so it isn't read as disagreeing with the KPIs.
- **Malformed messages:** rejected and counted. The mock sends some broken JSON and wrong shapes on purpose.
- **Duplicate ids:** skipped and counted separately, so React keys stay unique.
- **Old timestamps:** anything older than the 5 minute history is rejected, so the list and the KPIs see the same events.
- **Dropped connection:**
  - The status shows the attempt number and a countdown.
  - A banner explains it, and panels are marked Stale.
  - After 8 attempts it shows the error state with Retry.
- **Paused:**
  - The view freezes while the stream keeps buffering.
  - Filters still work on the frozen data.
  - Resume publishes the latest data immediately instead of waiting for the next tick.
- **Burst:** batching caps the number of renders and the pending cap limits the work per flush. Overflow is counted as dropped.
- **Buffer resized at runtime:** the newest events are kept and the de-dup set is trimmed to match.
- **Scrolled list:** if you've scrolled down, the scroll position is shifted by the number of new rows so the rows you're reading stay put. At the top it stays a live tail.

## Decisions

These are the "why" behind the less obvious bits:

- **Connection status is a discriminated union.** Each state carries only its own data: `attempt` and `nextRetryMs` exist only on `reconnecting`. `toStatus` (client state to UI state) and the label switch in `ConnectionBar` both end with `const unreachable: never = ...`, so adding a state fails the build until both handle it.
- **Paused is a UI state, not a transport state.** The client only knows connecting/open/reconnecting/failed/closed, and the hook adds paused on top. That's why reconnecting still shows while paused: the connection problem matters more.
- **Mutable buffers live in `useState(() => new X())`, not `useRef(new X())`.** `useRef(new X())` builds a new object on every render and throws it away. The lazy initializer only runs once.
- **Backoff uses "equal jitter".** The delay is half the exponential value plus a random part of the other half, capped at 15 s. Lots of clients don't reconnect at the same moment, and there's still a minimum wait.
- **The flush timer drains even while paused.** Otherwise pausing would make the pending queue grow until the cap.
- **When nothing new arrives, the snapshot still refreshes once a second.** That way the time window and rate keep moving during a drop instead of looking frozen.
- **Pending is capped by count, not bytes.** Each message is already limited to 4 KB, so 10,000 is a known upper bound.

Two things that are easy to miss:

- Rows are keyed by id, but their `top` changes when new events arrive at the top, so the visible rows do re-render each flush. That's about 20 small rows, which is cheap, and it's the cost of newest-first ordering.
- Two windows exist on purpose: KPIs and the chart use the 5 minute per-second history, the list uses the raw buffer. The list header shows when the buffer is the shorter one. The fix for a longer list is a bigger buffer, which is a memory trade-off the user can make from the controls.
- `connect()` doesn't emit `reconnecting` itself. `scheduleRetry` does, with the delay, so the UI always gets the attempt number and the countdown together.

## Tests

`npm test` covers:

- `parseEvent`: valid input, every missing field, wrong types, non-finite numbers, oversize payloads, long strings, hostile input, XSS text.
- `RingBuffer`: cap held over 1,000 pushes, a burst bigger than the cap, resizing.
- Backoff limits, env parsing, bucket and KPI maths, the virtualization range maths, client-to-UI status mapping.
- `StreamClient` with a fake WebSocket: reconnect attempts, giving up, the token not being in the URL, no reconnect after close.
- `useLiveStream` against the mock feed with fake timers: going live, the buffer cap, pause freezing the snapshot, resume catching up, clear.
- `EventsList`: renders only a window of rows, shows HTML as text, empty-feed vs filtered wording, the buffer coverage note.

## Trade-offs and what I'd do next

- **p95 latency comes from the raw buffer.** At high load with a small buffer it's a sample of the last few seconds, not the whole window. A t-digest or histogram per bucket would fix that.
- **Scrolled-away rows can still be evicted.** Anchoring keeps the rows in place, but if the buffer is full the oldest ones eventually drop off. A "N new events" pill plus freezing the list while scrolled would be the next step.
- **Clear keeps the filters.** That's deliberate (clear data, not your view), but a separate reset-filters button would help.
- **The chart is hand-rolled.** It has no tooltips or zoom. If those were needed I'd move to uPlot, which is small and canvas-based, rather than an SVG library.
- **Parsing runs on the main thread.** At much higher rates I'd move parsing and aggregation into a Web Worker and post snapshots back.
- **The service filter list comes from the buffer.** A service that only appears in older buckets disappears from the dropdown.
- **No server-side auth.** The token flow is a stub (`setStreamToken`) to show where a real token would come from, such as a login response kept in memory.
