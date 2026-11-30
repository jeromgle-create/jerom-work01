# Implementation patterns

Code shapes that worked. Adapt names; keep the ideas.

## Contents
1. Sync loop (server + client)
2. Name tags without drei Html
3. 2D collisions
4. Zones and portals
5. Generated interiors
6. Chat with server-side recipients and meeting groups
7. Proximity voice (WebRTC mesh)
8. Deterministic rides and shared vehicles
9. Minimap from layout data
10. Click / tap to move (A*)
11. Camera: pinch zoom, drag pan, fog
12. Deploy (Render)
13. Shops: orders, wallet, seats, NPC customers
14. Walk-in buildings from a model
15. Arm poses: carrying and drinking
16. Museums with real 3D scans (public data)

## 1. Sync loop

Server keeps `players: Map<id, {x,z,ry,...}>` and a `dirty` set; `move` clamps to the nearest
walkable rectangle and marks dirty; a 66 ms interval emits `io.volatile.emit("state", [[id,x,z,ry],...])`.
Client sends `move` at most every 66 ms and only when changed; remote avatars lerp toward the
latest target (`a = min(1, dt*10)`) and **snap when the jump is > 8 m** (portal). Keep remote
targets in a plain `Map` outside React; React state only for the player list.
Re-join on socket `connect` (ids change after reconnect).
**Speed check** on `move`: per-player budget `min(burst, budget + speed·dt)` (speed ≈ 1.5× walking,
burst ≈ 2 s of walking to absorb network hiccups); a move longer than the budget is refused unless it
starts near a portal mat and ends near its landing; refused → keep the old position and emit
`correct {x,z}` (throttled) so the client snaps back. While riding, ignore the client and set the
position from the shared ride pose; on arrival put the rider at the landing. Disable with a
test-only env var for debug teleports.

## 2. Name tags

Render tags as absolutely positioned DOM divs (`pointer-events: none`). Each frame:
`v.set(x, y + 2.45, z).project(camera)`; hide when `v.z > 1` or off-screen; else
`transform = translate(px, py) translate(-50%, -100%)`. Cheaper than per-avatar portals and
immune to React-root issues.

### Realistic surfaces and light without assets
Paint grey-scale textures on canvases (value-noise mottling + specks/blades/bricks/pavers) and sample
them by world position in a patched MeshStandardMaterial (`onBeforeCompile`: pass world position and
normal — including `instanceMatrix` — to the fragment shader, pick xz/xy/zy by the dominant normal,
multiply `diffuseColor`). Instanced boxes then get real-scale textures with no UVs, and instance
colours still apply. Light: three's `Sky` rendered once into a cube map (`CubeCamera`) as the background when the sun is
static (the scattering shader per pixel per frame is costly), and bake the
environment from a soft LDR gradient dome — the Sky shader is HDR and washes everything out as IBL;
directional sun whose shadow box follows the player (snap to a grid), `shadows="soft"`, a weak
hemisphere fill. Glass = low-roughness metallic material reflecting the env; at night use an
emissive "lights on" glass. Buildings that block the camera in narrow spaces: cut them away (scale
down) while the player is there. Always compare before/after screenshots of fixed views.

Cable rides (chairlifts, gondolas): model ONE closed cable loop — up line, half-circle round a
horizontal bullwheel, down line, half-circle — and derive everything from it (tube cable, ambient
chairs by distance along the loop, rider poses on their direction's line). Keep the cable low inside
stations (riders board at seat height) and ramp it up to the first tower; put the boarding mat under
the waiting chair and the landing beside the arriving line. Never end a cable in mid-air.

Interiors from generated boxes: tag each item with a surface (wood grain by a set of furniture
colours, floor boards / tiles from the floor call) and draw one instanced mesh per surface; add
windows on outer walls only where boards, cabinets and wall signs leave the span free.

Parks: water = low-roughness material with a canvas-made ripple normal map whose offset drifts each
frame (small pools: calm, no normal map); ring roads as one ring mesh, not tiles; animals from
ellipsoids/tapered cylinders sized like the old boxes. Designed signage (e.g. from a design tool such
as Adobe Express) goes in as image planes with a text-sign fallback; ship images, not fonts.

### Dressing a mannequin without new assets
Colour a single-mesh mannequin by body region in the shader from the bind-pose vertex position
(`vBind = position` before skinning, normalised by the geometry's bounding box): head/hands skin,
upper body shirt (player colour), legs trousers, feet shoes, short sleeves by arm distance. Attach
hair (cut sphere) and eyes to the head bone — check the bone's axes and units with coloured marker
spheres first. Vary hair/trousers/skin by a hash of the player id (unsigned shifts).

### Webtoon / comic style for avatars (optional switch)
Keep it a per-viewer toggle (remember it locally) and limit it to people so places stay realistic.
Cel shading: `MeshToonMaterial` with a 3-texel `NearestFilter` ramp (≈150/215/255 — darker bands look
muddy), keep the same clothes-colouring shader and brighten the colours (~×1.4: toon materials get no
environment light). Ink outline: a back-face copy of each skinned mesh sharing geometry and skeleton
(`new SkinnedMesh(geo, mat); bind(skeleton, bindMatrix)`) whose vertex shader pushes `transformed`
along `objectNormal` right after `#include <skinning_vertex>`; size the push from the mesh's own bounding
box (rig units vary — a fixed 0.9 made a black blob). Hair: a slightly scaled back-face shell. Bigger eyes
with a white glint sell the look.

### Cute anime style and clothes
Colour and outlines alone barely change a realistic mannequin — change the proportions: scale the
whole body (~0.8) and the head bone (~1.6, set every frame after the mixer, since clips carry scale
tracks), keep shading soft (4 bright bands, a little pastel — too much washes everything white), thin
warm-brown outlines, big brown eyes with a glint, blush, rounder hair. Clothes without new models:
paint garments in the skinning shader by bind-pose height/width (sleeve length, collar + tie, bib +
straps, dress / coat length, boots) and add simple parts on bones (a flared open cylinder on the hips for
a skirt, a hood on the neck, hats on the head). Let people pick clothes on the join screen ("auto" =
server picks), validate on the server and broadcast with the player so everyone sees the same outfit.
Don't copy a specific studio's characters; aim for the warm, cute feel.

### Clothes that hide a mannequin's joints, and a face
A Mixamo mannequin's ball joints show through painted-on clothes. Add a cloth layer on the bones:
open cylinders along each arm / leg bone (measure lengths from the bind pose, radii from skinned vertices
with `SkinnedMesh.getVertexPosition`), spheres at shoulder / elbow / knee so bending leaves no gap, a band
at the waist, a seat over the hips, flared cones for long skirts (a dress from the hips, a hanbok chima
from the chest). Formal wear works this way: suit (dark jacket, shirt V + tie painted in the shader,
jacket hem cone), long gown, hanbok (wide sleeves, ribbon). For long clothes, also hide the torso: build elliptical ring-stack shells on the hips and chest bones
from measured half-width / depth per height (+1–1.5 cm), put tie / buttons / collars on as flat boxes at the
shell's front, and make the outline a grown BackSide copy of the same stack (outward winding, or the
"outline" covers the clothes). Hairstyles are pieces on the head bone (curtains open at the face for bob /
long hair, tails, a bun that drops low under a hat, curl blobs), picked on the join screen. For close zoom,
limit by real camera distance (~1.8 m), raise the camera to face height and aim at the chest.
Give every style a nose and a smiling mouth
(half torus) on the head bone, not only eyes.

### Retro TV-anime style
For a 1970s–80s cel look (asked for by naming a classic show — make the era's general look, never the
show's characters): two flat bands only, bold dark-brown outlines (~2.5× the webtoon width), colours
faded slightly towards a warm cream, big round white eyes with black pupils (place the pupil on the
white's surface, not its centre), thick brows, chunky cone spikes for hair (hide crown spikes under hats),
slightly lanky proportions (body ~0.96, head ~1.15). Offer it as one more option in the style cycle.

### Realistic avatars
Rigged glTF (e.g. a Mixamo mannequin with idle/walk/run), meshopt-compressed (~0.4 MB) and loaded
with three's `GLTFLoader` + `MeshoptDecoder` (bundled). Per player: `SkeletonUtils.clone`, own
`AnimationMixer`, materials cloned and tinted with the player colour, `frustumCulled = false` on
skinned meshes. Measure the avatar's speed from its world position each frame and blend idle → walk
→ run weights (time scale ∝ speed); treat jumps > 8 m as 0. Seated on rides: bend thigh and knee
bones after `mixer.update` and lower the body. Size by bounds after `updateMatrixWorld` (rigs carry
0.01 scales). Clips don't transfer between differently built rigs by bone name alone. Keep the old
primitive avatar as the Suspense fallback.

## 3. Collisions

```ts
type Collider = { kind: "circle"; x; z; r } | { kind: "box"; minX; maxX; minZ; maxZ };
function pushOut(pos, colliders) {
  for (const c of colliders) {
    if (c.kind === "circle") { /* push along center→pos to r + R */ continue; }
    const cx = clamp(pos.x, c.minX, c.maxX), cz = clamp(pos.z, c.minZ, c.maxZ);
    const d = hypot(pos.x - cx, pos.z - cz);
    if (d > 1e-4) { if (d < R) /* push to R from closest point */; }
    else { /* inside: try the 4 side exits nearest-first, take the first not inside another collider */ }
  }
}
```
Then clamp to the zone rectangle. Walls = thin boxes with gaps for doors.

## 4. Zones and portals

`zoneAt(x)` from x bands. Portal = `{ from, rect, to:{x,z,ry}, kind }`. After moving, if
`portalAt(pos)` and cooldown passed → set position to `to`, cut the camera (don't lerp across the
map), send position immediately. Landings must be outside every portal rect (test this).
Render only the current zone's scenery; fog/background per zone.

## 5. Generated interiors

Floor = rows of rooms (`north` above a corridor at z∈[-2,2], optional `south` row), each
`{name, kind, width}`; pad short rows with a solid `void`. Generate: outer walls (camera-side
wall low ≈ 1 m), corridor walls with a 2.4 m door gap per room (open kinds like halls/stairs have
no wall), partitions, nameplates above doors at `wallHeight + 0.35`. Per-kind builders furnish in
room-local coordinates with helpers that **auto-skip anything overlapping the doorway clear
zone**, mark solids for colliders, and run spans along walls that avoid the door. Batch all boxes
of a floor into one `InstancedMesh`. Stairs: two pads at the corridor end of the stairs cell (▲/▼),
landing in the corridor in front of the other floor's stairs.

## 6. Chat

Scopes: `near` (sender within 3 m and same `locationKey`), `group`, `all`. Server computes the
recipient list and `io.to(id).emit` each — clients never see conversations they aren't in, so
speech bubbles are private too. `locationKey(x,z)` = room key, with open areas folded into
the corridor so walls separate conversations.
Meeting groups every 300 ms: edges where distance ≤ 3 m **for ≥ 1.5 s** (dwell; ignores walk-bys
and spawn overlap) or an existing link ≤ 4 m (hysteresis); connected components of size ≥ 2.
Keep a group id when most members continue; emit `group:state {id, members}` on change and
`null` when leaving. Client keeps one log per meeting, read-only once ended, and resumes the log
when the same people meet again.

## 7. Proximity voice

Join button → `getUserMedia` (echo cancellation etc.) → `voice:join` ack lists peers → newcomer
offers to each, others answer (no glare). Signaling relayed only between voice participants,
size-capped. Remote stream: attach to a muted `<audio>` (Chrome needs it) and route through
`MediaStreamSource → Gain → StereoPanner → destination`. Every 100 ms set gain from distance
(full ≤ 3 m, silent ≥ 16 m), ×0.3 when in a different `locationKey`, pan by relative x; RMS of an
analyser → "speaking" indicator. Cap the mesh at ~8. Serve ICE servers from `/api/ice` driven by an
env var for adding TURN later.

## 8. Rides

Shared `ridePose(ride, dir, u)` from a polyline sampler (arc-length; extrapolate outside [0,1]
for trailing cars) + height profile (rise, cruise, descend). Server on `ride:start`: validate the
player is near the station, put them into a vehicle still waiting there with a free seat or open a
new one with `start = now + boardWait`; ack `{vehicle, seat, start}` and broadcast it. Clients
compute every rider's pose from `serverNow() - start` (clock offset taken from the join ack) and
`seatPose` (car offset along the route + side offset in the car); render one vehicle per vehicle id.
Lock input while seated, end when the rider's own car reaches u = 1 + car·gap, step off side by side.
Late joiners get rides from the player list.

Round trips (a train round the lake, pedal boats): mark the station `loop` so there is one stop
and one portal and the route ends where it starts; keep a vehicle parked at the stop whenever nobody
is boarding (the visitor gets into the train they see, and the next one appears), and replace any
purely decorative vehicle on the same track. Express car spacing per ride (`gap` as a fraction of
the route) — one global fraction makes cars on a long loop drift metres apart.

Realistic chairlift: model ONE cable loop (up line on one side of the axis, bullwheel half-circle at
each end, down line on the other side) and move chairs by arc length along it; inside stations
keep the cable low (`station` height) and ramp up to cruise height over the first ~10 %, so riders
board at seat height. Seat height = cable − hang. Put the boarding mat under the waiting chair.

## 9. Minimap

2D canvas redrawn every 150 ms from the same layout data (buildings, rooms with names, portals,
lakes…); self = arrow rotated by heading, others = dots. Tap opens a full map with tabs for every
zone. Stack the "where am I" label and the minimap in one flex column so long labels push it down.
Render the full-map overlay with a portal on `document.body`: inside the HUD corner's stacking context
it ends up under other HUD panels on phones, whatever its z-index. Make it easy to put back small: a big
"◀ 작게" button in the top-left corner (where the small map lives), a tap on the map itself, Esc and ✕.

## 10. Click / tap to move

Walkability grid per zone (0.5 m indoors, 0.75 m outdoors) built lazily by running the real
`collide()` at each cell. A* (8-dir, no corner cutting), string-pull with line-of-sight,
portal mats blocked unless the click is on that mat, unreachable target → closest explored cell.
Tap = single pointer, ≤ 10 px, ≤ 500 ms by `e.timeStamp`; raycast to the ground plane.
Keys/joystick cancel; zone change drops the path. Show a pulsing ring at the target.

## 11. Camera

Offset per zone type (outdoor pulled back + look ahead; indoor steep). Zoom multiplies the
offset (pinch: ratio of finger distances; wheel: `1.0015^deltaY`; clamp e.g. 0.5–8) and fog
near/far scale with zoom. Drag pan: one pointer beyond the tap threshold → raycast previous and
current pointer to the ground and add the difference to a pan offset (map-style); camera copies
the target exactly while dragging; clamp the looked-at point to the zone; "back to me" button and
movement keys ease the pan to 0; zone changes reset it. Extend ground planes past the walls.
For a large max zoom (8x) also raise the camera `far` plane (≈2500) and pad ground planes by
~600 m, or zoomed-out views show empty sky / clipped scenery at the edges; check screenshots at
the max zoom in every zone.

### Floating thumb joystick (phones)
Don't pin the joystick to one corner (left-handed players): a touch that starts in the lower ~40 %
of the screen becomes the joystick, centred where the thumb landed; it follows the thumb and
disappears on release. Drive it from the canvas pointer handler (capture the pointer, small dead
zone, never pan with that pointer, ignore a second finger as a pinch while steering) and keep a
quick tap there as tap-to-move. Show a one-time hint ("아래쪽을 엄지로 눌러 이동"). Pans must then
start above that area — remember to move test drags too.

### On-screen camera pad
A corner pad with hold-to-act buttons (turn left/right around the player, tilt higher/lower, slide
up/down/left/right, zoom in/out, reset) writes rates into a shared object; the scene applies
`rate × dt` each frame. Keep the camera as an offset turned by `yaw` and an elevation `+ pitch`
(clamped ~7°–86°), turn the look-ahead with it, and turn keyboard / joystick input by `yaw` so
"forward" stays screen-forward (verify: after turning, W moves along the camera's facing). Show a
compass needle rotated by yaw; fold the pad by default on phones.

## 12. Deploy (Render)

Web Service, root dir = the app folder, build `npm ci --include=dev && npm run build`, start
`npm start`, health `/healthz`, `NODE_ENV=production`. With an API key you can create the service
(`POST /v1/services`), poll `/deploys`, cancel a stuck deploy and redeploy. Auto-deploy the main
branch after merging PRs; re-test on the live URL.

## 13. Shops: orders, wallet, seats, NPC customers

- **Server decides everything shared**: `shop:order` (near the counter, one open order, wallet ≥
  price → deduct, `readyAt = now + prep`), `shop:pickup` (after `readyAt`), `shop:sit` (one person per
  stool, only from beside it; first request wins), `shop:sip` (one at a time, `sipUntil`), `shop:stand`.
  Broadcast each player's `{seat, order}`; send the wallet only to its owner (join ack + private
  event). Refill ("pocket money") only when nothing is affordable, so it can't be farmed.
- Clients render from that state: cup on the counter / in the hand / on the table in front of the
  stool; the sip lift is computed from `serverNow()` vs `sipUntil`, so everyone sees the same sip.
- Context buttons for what you stand next to (order, pick up, sit, sip, get up, talk) + one key (E).
- **NPC customers without network traffic**: a fixed routine (walk in, order, carry, sit, sips,
  leave) evaluated from `serverNow() % cycle` with per-NPC offsets; reserve their table so they never
  need a player's seat. Speech bubbles fire when a phase starts (same on every client).
- Stools: seat pose = stool position facing the table, body lowered to stool height; standing up
  puts the player at a "stand spot" just off the stool (keep it free of colliders — test it).

## 14. Walk-in buildings from a model

- Sink the model so its floor top is at y = 0 (players walk at 0); turn it so the door faces where
  people come from; write `roomToWorld` / `worldToRoom` helpers once and use them for colliders,
  seats and "inside?" tests.
- Colliders: walls as thin boxes with a door gap ≥ 2 × player radius + 0.7 m (1.6 m for r = 0.45);
  put the door centre on the path-finding grid so click-to-move can go through.
- Door: rotate the hinge pivot towards "open" while anyone (local, remote, NPC) is within ~2.4 m.
- Inside: hide the camera-side wall and the roof (dollhouse), switch to the steeper indoor camera,
  and give the room its own chat key so near-chat doesn't pass the walls.

## 15. Arm poses: carrying and drinking

- On a Mixamo rig, add local rotations to `RightArm` / `RightForeArm` / `RightHand` **after**
  `mixer.update` each frame (clips overwrite bones), blended by weights:
  `hold` (forearm level in front), `table` (hand on the table when seated), `mouth` (hand at the
  mouth). Slerp identity → each target by its weight; later poses win.
- Tune one axis at a time on side-view screenshots (X Bot: local y swings the upper arm forward and
  bends the elbow; x brings the arm in). Values that worked: hold arm (0, .3, 0) fore (0, 1.3, 0);
  table arm (0, .9, 0) fore (0, .9, 0); mouth arm (.4, .7, 0) fore (0, 2.3, 0).
- Don't forget the other arm: whenever the body sits, rest both forearms on the thighs (right
  (0, .3, 0)/(0, 1, 0), left mirrored (0, -.3, 0)/(0, -1, 0)); at a table lay the free forearm on it
  (left (0, -1, 0)/(0, -.4, 0)). A straight arm hanging through the seat looks broken.
- Publish the hand's grip point (`hand.localToWorld(gripOffset)`) to a map keyed by person; cups
  follow it — carried, and during a sip (first fifth: table → hand, then in the hand, tipped at the
  top). Without this the cup floats on a scripted path while the arm hangs still.

## 16. Museums with real 3D scans (public data)

- Korean public sources: 국립중앙박물관 누리집 "3D 데이터 검색" (zip per artifact: OBJ + 8k JPEG, PLY, STL;
  공공누리 제1유형 = credit the source), 소장품 pages (era, material, size, designation, text), and the
  collection search Open API on 문화공공데이터광장. Don't use official logos; say it is a simplified
  reconstruction; show "자료 출처: … 공공누리 제1유형" in the space and on each artifact card.
- Pipeline: obj2gltf (geometry only — it drops an 8k texture) → glTF-Transform script: add the JPEG
  resized to 2048 WebP, weld + simplify to ~50k triangles (cluster-simplify only when seams block it and
  check the texture didn't scramble), rotate Z-up → Y-up (some files are already Y-up: if depth > height,
  rerun), scale mm → m or to the real height from the collection page, feet at y = 0, meshopt. Result
  0.3–1.3 MB per artifact. Verify each file's inner number matches the collection number.
- Show real size on pedestals / glass cases, but real objects are tiny on screen: give the gallery a
  closer camera and an artifact card with a rotating close-up (second small canvas + OrbitControls,
  frame by the bounding box, flat pieces from above). Draw scans two-sided (thin sheet metal).
- Make the way in obvious: a gate structure (pillars, banners, a big name sign on both faces) with the
  door mat between its pillars, facing the camera so visitors see the name and walk through it; add a
  pointing sign where people arrive and keep props (booths) out of the approach.
- Reuse the building/room system (one-storey building, gallery room kind) so walls, doors, minimap,
  chat rooms, path-finding and reachability tests come for free.

### Better avatars from a free modular character pack
The biggest jump in avatar quality is a real character pack, not more primitives on a mannequin.
Quaternius' "Ultimate Modular Men / Women" packs are CC0 (public domain), glTF, every character on the
same skeleton per pack, each split into head+hair / top / legs / feet. Build one kit file per body type
with glTF Transform: `mergeDocuments` each character into the base file, move its mesh nodes onto the base
skin (`node.setSkin(baseSkin)`, same bind pose), name them `<Character>_<part>` (classify by height),
keep only the clips you use, `meshopt()`; then re-read the output and dispose accessors only Root
references (the merges leave ~20k of them; that re-read pass took the files from 5.5 MB to 1.6 MB).
At runtime: clone with SkeletonUtils, remove the parts not picked, tint the top's largest non-skin
material with the player colour, swap materials per drawing style, and draw eyes / mouth as canvas-texture
decals on the head bone at the head mesh's eye vertices (find them by material name; blink by scaling).
Write extra poses (sitting, holding a cup) as directions for each limb bone in the body frame and aim the
bones there after the mixer: they survive a rig change, unlike euler offsets tuned for one skeleton.
Offer a join screen with body type + one picker per part and a small turning 3D preview.
Check the pack's license file, and leave out characters that don't fit the setting.

### Artifact close-up you can pinch on a phone
A small 3D view inside an info card (~150 px tall on phones) is too small to pinch. Add a "⛶ 크게 보기"
button that opens the same view full screen through a portal on `document.body`: one finger turns
(OrbitControls), two fingers spread / pinch to zoom, wheel on desktop, a big "✕ 닫기" back to the card.
Let it zoom close (minDistance about a quarter of the object size) so glaze, inlay and folds show.
Check it with CDP two-finger touch events and a test-build hook that reports the camera distance.

### One place, several doors; renaming the world
Let a door list hold more than one entrance into the same building (e.g. a museum reached from the park
and straight from the school field): the first owns the wall exit, each extra door adds its own enter mat
outside and a "back" mat inside that returns to where it came from, so people can leave either way.
Share the gate model between zones as one component with its colliders. Keep the school / world name in
one constant that every sign and label reads; only signs baked into images (made in a design tool) need
re-exporting when it changes. Keep emoji out of canvas-texture sign text.

### Livelier animals: drawn ones and real animated models
- Drawn animals: rounded parts (ellipsoids, tapered cylinders), coats painted on canvas textures (giraffe
  patches, zebra stripes on sphere UVs), eyes, tails, ears. Name parts the frame loop moves: legs hinged at
  the hip (diagonal pairs swing), a neck that dips to graze, a waddle, a hop, a folding leg.
- Walk → stop → walk without state machines: progress p(t) = speed·(t + sin(ωt+φ)/ω), so dp/dt =
  speed·(1+cos) goes to zero now and then; use (1+cos)/2 as "how much it is walking" for leg swing and
  clip weights.
- Real models: Quaternius' CC0 "Ultimate Animated Animals" (deer, stag, horse, cow, alpaca, donkey, fox,
  wolf, dogs; no giraffe / elephant / lion / penguin / flamingo). Keep only Idle / Walk / Eating clips and
  meshopt them (~230 KB each); clone with SkeletonUtils, scale to a real height, blend Walk by speed and
  Eating when still. If a Google Drive pack says "Quota exceeded", it stays that way for hours: ask the
  user to download it in a browser and attach the files in chat.
- Put pen name plates on the fence front, not above it, or they hide the animals when zoomed in.

### Sitting on the seat, and cups that stay in the hand
- Work out the seated drop from each rig's own hip height (hips end just above the seat top); a fixed
  drop tuned on one model sinks shorter models into the chair.
- Check the hierarchy: many game rigs keep the feet (and IK targets) under the root, not under the shins.
  Aim the shin at a bind-pose tip point in its own frame and move the foot bone to the shin's end when
  posing, or seated feet stay inside the floor.
- Bones without clip tracks (fingers) keep whatever you set: save their rest rotations and restore them
  every frame before adding a pose, or the pose adds up and spins.
- A carried cup placed from "last frame's hand position" lags and drifts. Let the avatar call registered
  followers right after posing the arm, with a grip frame (palm centre a cup-radius in front of the palm,
  upright, turned with the body), and place the cup from that. Curl the fingers round it while holding.
- Verify with numbers as well as pictures (hip, knee, foot heights vs the seat and floor).

