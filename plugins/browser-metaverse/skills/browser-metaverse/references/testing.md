# Testing a browser metaverse

Three layers; together they caught every regression in a 15-PR project.

## 1. Headless simulation (seconds)

Bundle the client's collision / layout / path modules with esbuild (platform `browser`, stub
`location`/`window` so socket clients can initialize) and run in Node:
- **Flood fill** from each zone's landing point over a 0.25–0.3 m grid using the real `collide()`
  (a cell is free if collide leaves the point unchanged). Assert every room, portal and door is
  reached and every portal landing is free and not on a portal.
- **Random walks** from standable points (never start inside furniture — players can't be there):
  never enter solid buildings, never cross between two rooms except through doors.
- **Path walks**: plan with the A* module, then walk the waypoints with real collisions and portal
  checks: arrives; enters a clicked mat; doesn't enter a mat that is merely on the way; a click in a
  fenced area ends outside the fence.

## 2. Socket bots (seconds)

Plain `socket.io-client` connections that join and `move` to exact spots: chat scope delivery
(near radius, wall separation, groups chained, hysteresis, dwell), ride guards (far from station,
bad index, double boarding), shared vehicles (seats, departure, capacity).

## 3. Browser E2E (minutes)

Playwright Chromium with `--use-gl=swiftshader --enable-unsafe-swiftshader` (+
`--use-fake-ui-for-media-stream --use-fake-device-for-media-stream` for voice). Software
rendering runs at a few fps: give generous timeouts and use debug teleports to reach places.
- Multiplayer: separate browser contexts; read the other page's DOM (name tag visibility, chat list).
- Mobile: `devices['iPhone 13']`; gestures via a CDP session:
  `Input.dispatchTouchEvent` with **explicit `timestamp`s** (tap = 80 ms) — otherwise CDP waits
  for the busy page and taps look like long presses. Pinch = two touch points moving apart.
- Voice: wait for `connectionState === "connected"`, then check gain at known distances.
- Close contexts between sections; two heavy pages in one browser distort timing.
- Start actions of several players in parallel (`Promise.all`) when they must land within a time
  window (shared vehicle boarding); richer graphics slow software rendering further.
- Don't rebuild the served `dist/` while a suite runs against it.
- A busy scene can drop software rendering below 1 fps (seconds per screenshot): short animations
  can't be caught live. Add test-build-only hooks that freeze them (e.g. `window.__sip = 0.5`,
  forced arm poses, tunable angles) and screenshot the frozen state.
- Compare a moving rider's position with the shared pose function at the time *that page* was read
  (not two pages read "at once"), with slack for one slow frame.
- After moving a player, wait until the other page sees the new position before measuring
  distance effects (voice gain, proximity chat); prefer `waitForFunction` over fixed sleeps.
- Always look at screenshots for layout/occlusion problems (HUD overlap, labels, walls hiding
  players, empty sky at map edges) — assertions won't catch them.
- Teleport hooks exist only in the test build (build flag), so after each deploy run a separate
  teleport-free smoke test (join, walk, chat, map, zoom, "teleport hook absent").
- Re-run against the production URL after each deploy (through a proxy: launch with
  `proxy: { server: HTTPS_PROXY }` and `ignoreHTTPSErrors`). Test users are visible to real users.
- Position checks on moving rides: a software-rendered page can be a couple of seconds behind, so allow
  about speed × 2–3 s of error (a 5 m/s train needs ~14 m), and start riders right next to the boarding
  mat so both make the shared departure wait.
- Buttons pressed right after joining can time out in `page.click` while the page builds every avatar:
  press them with `element.click()` in `page.evaluate` and wait for the resulting state instead.

## Making the browser tests fast (measured: 23 min → 12.5 min, same 70 checks)
Software WebGL is the slow part, so draw less and run more at once:
- A test-build-only `?lowgfx=1` switch: no shadows, pixel ratio 1, no antialiasing. Guard it so the live
  build compiles it away, and keep full graphics for screenshots people look at.
- Split the browser sections into groups (about one per 1–2 CPU cores) balanced by measured times, each
  against its own server so test players never meet; run the light headless suites side by side first.
  In the runner, `wait` only for the test processes, not the background servers.
- A "changed" mode that maps the git diff to the sections it can affect, for quick checks while working;
  run everything once before deploying.
- Skip the build when a hash of its inputs and flags matches the last test build.
- Replace fixed pauses after teleports with "wait until the page stands there, then a few frames".
- Parallel groups make every page slower: loosen only timing-sensitive tolerances (moving riders, WebRTC
  setup) and wait for both pages to be in place before measuring distance-based effects.
- Print each section's time so the balance table can be updated.

