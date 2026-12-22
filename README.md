# Live Dashboard

A small real-time monitoring dashboard in React + TypeScript + Vite.

It shows KPI cards, a latency chart and a list of recent events. Data comes from a simulated feed in the browser by default, so there's no backend to run. If you set `VITE_STREAM_URL` to a WebSocket it uses that instead.

## Running it

```bash
npm install
npm run dev
```

Then open http://localhost:5173

Tests: `npm test`

## Config (optional)

Copy `.env.example` to `.env.local`:

- `VITE_STREAM_URL` - ws:// or wss:// URL, leave empty for the simulated feed
- `VITE_BUFFER_SIZE` - how many events to keep in memory (default 500)
- `VITE_FLUSH_MS` - how often the UI updates (default 250)
- `VITE_MOCK_RATE` - messages per second for the simulated feed (default 40)
- `VITE_MOCK_DROPS` - set to `off` to stop the fake connection drops

Buffer size, refresh rate and load can also be changed from the UI.

## How it's put together

- `services/streamClient.ts` - the only place that deals with the connection (WebSocket or mock). Handles reconnecting with backoff.
- `hooks/useLiveStream.ts` - collects messages, keeps the buffer, pushes updates to React on a timer, handles pause.
- `utils/` - validation, ring buffer, per-second stats.
- `components/` - just UI, gets everything through props.

## Performance

- Messages aren't put into state one by one. They're collected in a ref and the UI updates every 250 ms, so the number of renders doesn't depend on how fast messages come in.
- The event buffer has a fixed size, so memory doesn't grow over time.
- The events list is virtualized, only the visible rows are rendered.
- The chart is drawn on a canvas.
- Components are memoized and filtered data is calculated with `useMemo`.
- Totals and the chart come from per-second counts, so they stay right even when the buffer only holds a few seconds of events. The list shows how many seconds it covers when that happens.

## Security

- Every message is validated before it's used. Wrong types, unknown levels, huge payloads and bad timestamps are rejected and counted.
- No `dangerouslySetInnerHTML`. Text from the stream is rendered as plain text. The mock feed sends some XSS strings on purpose to check this.
- No keys or tokens in the code. If auth is needed the token is kept in memory and sent after the socket opens, not in the URL.
- Error messages are generic and nothing is logged to the console.
- Reconnects back off and stop after 8 tries.

## Edge cases

Empty feed, filters that match nothing, malformed messages, duplicate ids, pause/resume, dropped connection and bursts of messages are all handled.

## If I had more time

- Better p95 (right now it's from the recent buffer only)
- A "new events" button when you've scrolled down the list
- Move parsing to a web worker for very high message rates
- Tooltips on the chart
