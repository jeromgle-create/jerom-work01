---
name: browser-metaverse
description: Build a browser-based 3D multiplayer metaverse (virtual campus, school, museum, park) from scratch - shared real-time world with avatars, proximity/group/global chat, WebRTC proximity voice, walk-in buildings generated from a floor plan, doors and stairs, rides, minimap, click/tap-to-move, mobile controls, realistic graphics without asset files, shops and cafes (ordering, wallet, seats, NPC customers, avatars that carry and drink), museums with real 3D scans from public data, anti-cheat, one-service deploy. Use it whenever someone wants a 메타버스, 가상 공간, ZEP/Gather-like map, 3D campus tour or a shop/카페 inside a virtual world, wants such a world to look more realistic, or wants a floor plan or real place turned into an online space - even without saying "metaverse".
---

# Browser metaverse playbook

A proven blueprint (built end to end for a school campus with 13 floors, 113 rooms, a park,
rides, voice and chat) for a multiplayer 3D world that runs in any browser, including phones.
Read this first; read `references/patterns.md` when you implement a specific mechanism — it has
the code shapes that worked.

## Talk to the user first

Ask 1–2 questions at a time, recommend a default, then build. The decisions that change the
architecture:
1. Real-time with others (yes → server + sync) vs. solo walkthrough.
2. Which spaces (outdoor only / buildings with floors / extra areas) and source material
   (a floor-plan PDF, photos, or "a typical X").
3. Chat/voice scope (proximity vs. global), and whether it must be reachable from outside
   (→ hosting; static hosts like Vercel can't keep WebSockets open).
If a real place or organization is involved: use a fictional name unless told otherwise, don't
commit source documents (floor plans) to a repo, use no official logos, and say plainly that a
public URL exposes the layout.

## Architecture (keep these choices; they make every later feature cheap)

- **One package, one service**: Vite + React + React Three Fiber client; Express + Socket.IO
  server that also serves `dist/`. Deploy as a single Node web service (Render works on the free
  plan; a Dockerfile keeps Fly/Railway open). No CDN assets; all geometry is primitives.
- **Server is a light authority**: clamps positions to walkable rectangles, broadcasts dirty
  positions at ~15 Hz (`volatile`), validates and rate-limits chat, decides chat recipients,
  relays WebRTC signaling, and timestamps shared events (rides). Clients predict their own
  movement and interpolate others.
- **One shared layout module** (plain ESM JS with JSDoc, imported by client *and* server) holds
  zones, floors/rooms, portals, ride paths and the "which room is this point in" function. 3D
  scene, collisions, minimap, HUD labels, server clamp and chat rooms are all derived from it.
- **Zones = far-apart rectangles in one coordinate space** (campus near 0, each floor at
  x = 200 + 150·i, extra areas further out). Teleport between them with portals. Sync, voice
  falloff and proximity chat then work without zone logic, and only the current zone is rendered.
- **2D collisions on the ground plane** (circles + axis-aligned boxes, `pushOut`), shared by
  movement, pathfinding grid and test simulations.

## Build order (each step shippable)

1. Join screen (nickname, colour) → world with avatars, WASD + mobile joystick, position sync,
   DOM name tags projected from 3D (not drei `<Html>`), all-chat with speech bubbles, reconnect.
   Deploy now so the user can try it with friends.
2. The place: outdoor scenery + building shells with colliders; HUD "where am I" label.
3. Interiors from data: floor plan → room list per floor → generated walls/doors/furniture
   (per-kind builders), portals for entrances and stairs. Dollhouse camera (no ceiling, low
   camera-side wall, boards on walls that face the camera).
4. Social: proximity voice (WebRTC mesh, gain by distance, quieter through walls), chat tabs
   near / meeting / all with server-side recipients.
5. Extras on demand: rides, minimap + full map, click/tap-to-move with A*, pinch zoom, drag pan.

## Turning a floor plan into a world

Read the PDF visually *and* extract its text layer (`pdftotext -layout`, `pdftotext -bbox` for
coordinates — schematic plans often draw floors as rows or columns, and coordinates tell which
room belongs to which floor). Present a per-floor room table to the user and get corrections
before building. Schematic plans have no scale: keep order/adjacency, standardize sizes
(classroom ≈ 9 m wide, office/storage 6 m, corridor 4 m). Encode rooms as
`{ name, kind, width }` per row; generate everything else.

## Verify like a user (non-negotiable)

Never report "done" from a build alone. Run the app (production build + server), drive it with
Playwright (Chromium with `--use-gl=swiftshader`), use two or three browser contexts for
multiplayer, `devices['iPhone 13']` for mobile, fake media flags for voice, and look at
screenshots. Add headless simulations for things a browser test can't cover exhaustively:
flood-fill reachability of every room/portal, random-walk wall checks, path walks. Add small
`window.__debug` hooks (teleport, read position/state) so tests don't depend on slow walking.
Gate the ones that change state (teleport) behind a build flag (`import.meta.env.VITE_DEBUG`) set
only by the test script, so the live site has none; keep a small teleport-free smoke test for
production. Back it with a server-side speed check (distance budget refilling at walking speed;
longer jumps only through portals; riders placed by the server) so modified clients can't jump
either — a test-only env flag turns it off for the test server. See `references/testing.md`.

## Pitfalls that cost real time

- TDZ: module-level tables used by an IIFE must be declared above it — a crash on page load.
- drei `<Html>` may render empty with newer React; project labels yourself.
- Emoji in canvas textures render as boxes on some systems.
- Camera occlusion: tall buildings hide players behind them — extend their colliders to the zone
  edge or switch to a steeper camera there; keep signs above wall height.
- Adjacent box colliders form seams that trap teleported players; push out toward a side that
  isn't inside another collider.
- Tap detection must use `event.timeStamp`; handler time makes taps look like long presses on
  busy/slow devices (and in CDP tests — pass timestamps).
- Fog: scale fog distances with camera zoom or zoomed-out views turn to haze. With a high max
  zoom (8x) raise the camera far plane and widen ground planes too.
- Free hosting sleeps when idle; WebRTC without TURN fails on some corporate/mobile networks —
  make ICE servers configurable by env so a TURN relay can be added without code changes.
- When editing files with scripted replacements, assert each match is unique.
- Another agent or person may ship the same feature in parallel: fetch the main branch and look
  before merging; extend what is there instead of stacking a second version.
- Every real point light costs the whole scene (it halved test fps here); fake lamps with
  emissive materials.
