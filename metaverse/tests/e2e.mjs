// Browser end-to-end checks with Playwright (software WebGL). Needs a running server.
//   MV_URL=http://localhost:4100 node tests/e2e.mjs            # all sections
//   node tests/e2e.mjs stairs rides                             # only some
// Sections: sync, stairs, rides, click, pan, zoom, map, voice, cafe, viewpad, loops, joystick, museum, toon
// Note: software rendering runs at a few fps, so walking is slow; timeouts are generous.
import * as L from "../shared/layout.js";
import { PAGE, check, settle, done, join, launch, order, pan, place, pos, rides, round, selfId, teleport, touch, walkUntil, zoom } from "./lib.mjs";

const want = new Set(process.argv.slice(2));
// each section's run time is printed when the next one starts (and at the end): "⏱ name 12.3 s"
let current = null;
let started = Date.now();
const lap = () => current && console.log(`⏱ ${current} ${((Date.now() - started) / 1000).toFixed(1)} s`);
const on = (s) => {
  const yes = want.size === 0 || want.has(s);
  if (yes) (lap(), (current = s), (started = Date.now()));
  return yes;
};
process.on("beforeExit", () => (lap(), (current = null)));
const browser = await launch();
const pages = [];
const open = async (...a) => {
  const p = await join(browser, ...a);
  pages.push(p);
  return p;
};
const closeAll = async () => {
  for (const p of pages.splice(0)) await p.context().close();
};
const P = L.PARK.cx;

if (on("sync")) {
  console.log("\n# sync: movement and all-chat between two players");
  const a = await open("가람");
  const b = await open("나래");
  await teleport(a, -17, 18);
  await teleport(b, -14, 18);
  await settle(a, -17, 18);
  await settle(b, -14, 18);
  await a.mouse.click(550, 250);
  const z0 = (await pos(a)).z;
  await a.keyboard.down("w");
  await a.waitForTimeout(1500);
  await a.keyboard.up("w");
  await b.waitForTimeout(800);
  const seen = await b.evaluate(() => {
    const el = [...document.querySelectorAll(".tag")].find((e) => e.textContent.includes("가람"));
    return el?.style.visibility;
  });
  check((await pos(a)).z < z0 - 1 && seen === "visible", "moving player is visible to the other player");
  await a.click(".chat-toggle");
  await a.click('.chat-tabs .tab:has-text("전체")');
  await a.fill(".chat-form input", "안녕!");
  await a.press(".chat-form input", "Enter");
  await b.click(".chat-toggle");
  await b.click('.chat-tabs .tab:has-text("전체")');
  await b.waitForFunction(() => document.querySelector(".chat-list")?.textContent.includes("안녕!"), null, { timeout: 10000 }).catch(() => {});
  check((await b.textContent(".chat-list")).includes("안녕!"), "all-chat message arrives");
  await closeAll();
}

if (on("stairs")) {
  console.log("\n# stairs: walk into every building, up to the top, down, and out (real key presses)");
  const p = await open("계단");
  await p.mouse.click(550, 220);
  const zoneOf = async () => L.zoneAt((await pos(p)).x);
  for (const door of L.CAMPUS_DOORS) {
    const path = [];
    await teleport(p, (door.mat.minX + door.mat.maxX) / 2, door.mat.maxZ + 1.2);
    await p.waitForTimeout(500);
    await walkUntil(p, "w", (q) => L.zoneAt(q.x) !== "outdoor");
    path.push(await zoneOf());
    for (const kind of ["up", "down"])
      for (;;) {
        const cur = await zoneOf();
        const pt = L.PORTALS.find((q) => q.from === cur && q.kind === kind);
        if (!pt) break;
        await teleport(p, (pt.minX + pt.maxX) / 2, pt.maxZ + 1.6);
        await p.waitForTimeout(400);
        await walkUntil(p, "w", (q) => L.zoneAt(q.x) !== cur);
        path.push(await zoneOf());
      }
    const cur = await zoneOf();
    const ex = L.PORTALS.find((q) => q.from === cur && q.kind === "exit");
    await teleport(p, (ex.minX + ex.maxX) / 2, ex.minZ - 1.4);
    await p.waitForTimeout(400);
    await walkUntil(p, "s", (q) => L.zoneAt(q.x) === "outdoor");
    path.push(await zoneOf());
    const floors = L.FLOORS.filter((f) => f.building === L.FLOOR_BY_ID[door.floor].building).map((f) => f.id);
    const expect = [...floors, ...floors.slice(0, -1).reverse(), "outdoor"];
    check(path.join(",") === expect.join(","), `${L.FLOOR_BY_ID[door.floor].building}: ${path.join(" → ")}`);
  }
  await closeAll();
}

if (on("rides")) {
  console.log("\n# rides: two friends share one lake loop train car and come back to the stop");
  const TS = L.PARK_RIDES.find((r) => r.name === "호수 순환열차").a; // its stop (mat, land)
  const a = await open("승객1");
  const b = await open("승객2");
  const board = async (p, x, z) => {
    await teleport(p, x, z);
    // the first frame in the park builds it: wait until we are really there before walking
    await p.waitForFunction(([x, z]) => Math.hypot(window.__mvDebug.pos().x - x, window.__mvDebug.pos().z - z) < 1, [x, z], { timeout: 60000 });
    await p.mouse.click(550, 220);
    await p.keyboard.down("w");
    await p.waitForFunction(() => !!window.__mvDebug.rides()[window.__mvVoice.selfId], null, { timeout: 30000 });
    await p.keyboard.up("w");
    const r = (await rides(p))[await selfId(p)];
    return { ...r, hud: await place(p) }; // read the HUD right after boarding, before departure
  };
  // Both walk onto the stop at the same time (boarding one after the other can miss the 8 s wait
  // when software rendering is slow).
  // start just south of the stop's mat and walk north onto it
  const mx = (TS.mat[0] + TS.mat[1]) / 2;
  const [ra, rb] = await Promise.all([board(a, P + mx - 0.4, TS.mat[3] + 0.5), board(b, P + mx + 0.4, TS.mat[3] + 0.5)]);
  check(ra.vehicle === rb.vehicle && ra.start === rb.start && ra.seat !== rb.seat, "same train, same departure, different seats", `${ra.vehicle} seats ${ra.seat}/${rb.seat}`);
  // (a slow page may first draw the HUD after departure: then it shows the ride under way)
  check([ra.hud, rb.hud].every((h) => h.includes("호수 순환열차") && /출발까지|타는 중/.test(h)), "HUD shows the ride (departure countdown or under way)", `${ra.hud} / ${rb.hud}`);
  await a.waitForFunction((s) => Date.now() > s + 4000, ra.start, { timeout: 30000 });
  // (the loop train runs ~5 m/s, so a page a few seconds behind — more with parallel test groups — is
  // 10-25 m back: allow 30 m; "same car" and the seat spacing are checked exactly from the layout)
  // Same car = side by side: both seats' poses at the same moment are next to each other. Each page
  // is checked against its own seat's pose at the time it was read (pages render at a few fps, so
  // reading two pages "at once" can be a second apart and put metres between moving riders; a page
  // also shows the pose of its last frame, up to ~1 s old under software rendering).
  const at = async (p, r) => {
    const { pos: q, t } = await p.evaluate(() => ({ pos: window.__mvDebug.pos(), t: Date.now() }));
    const u = Math.min(1, Math.max(0, (t - r.start) / L.RIDES[r.ride].duration));
    const e = L.seatPose(r.ride, r.dir, u, r.seat);
    return Math.hypot(q.x - e.x, q.z - e.z);
  };
  const [da, db] = await Promise.all([at(a, ra), at(b, rb)]);
  const u0 = 0.4;
  const ea = L.seatPose(ra.ride, ra.dir, u0, ra.seat);
  const eb = L.seatPose(rb.ride, rb.dir, u0, rb.seat);
  const gap = Math.hypot(ea.x - eb.x, ea.z - eb.z);
  check(L.seatCar(ra.ride, ra.seat) === L.seatCar(rb.ride, rb.seat) && gap < 1.5 && da < 30 && db < 30, "riding side by side (same car)", `car ${L.seatCar(ra.ride, ra.seat)}/${L.seatCar(rb.ride, rb.seat)}, seats ${gap.toFixed(2)} m apart, off the path ${da.toFixed(1)}/${db.toFixed(1)} m`);
  for (const p of [a, b]) await p.waitForFunction(() => !window.__mvDebug.rides()[window.__mvVoice.selfId], null, { timeout: 90000 });
  const end = await pos(a);
  check(Math.hypot(end.x - (P + TS.land[0]), end.z - TS.land[1]) < 3, "both stepped off back at the stop", `${(end.x - P).toFixed(1)},${end.z.toFixed(1)}`);
  await closeAll();
}

if (on("click")) {
  console.log("\n# click / tap to move");
  const d = await open("클릭");
  await teleport(d, -17, 20);
  await settle(d, -17, 20);
  await d.mouse.click(820, 330);
  await d.waitForTimeout(300);
  const o = await order(d);
  await d.waitForFunction(() => !window.__mvDebug.order().active, null, { timeout: 40000 });
  const q = await pos(d);
  check(o.active && Math.hypot(q.x - o.x, q.z - o.z) < 0.5, "desktop click walks to the clicked point", `${Math.hypot(q.x - o.x, q.z - o.z).toFixed(2)} m off`);
  const seq = (await order(d)).seq;
  await d.mouse.move(400, 400);
  await d.mouse.down();
  await d.mouse.move(520, 450, { steps: 5 });
  await d.mouse.up();
  check((await order(d)).seq === seq, "a drag is not a move order");
  await d.mouse.click(300, 300);
  await d.waitForTimeout(200);
  await d.keyboard.down("s");
  await d.waitForTimeout(400);
  await d.keyboard.up("s");
  check(!(await order(d)).active, "keyboard cancels a click move");
  await closeAll();
  const m = await open("터치", { device: "iPhone 13" });
  await teleport(m, -17, 20);
  await settle(m, -17, 20);
  const t = await touch(m);
  await t.tap(280, 360);
  await m.waitForTimeout(300);
  const mo = await order(m);
  await m.waitForFunction(() => !window.__mvDebug.order().active, null, { timeout: 40000 }).catch(() => {});
  const mq = await pos(m);
  check(mo.active && Math.hypot(mq.x - mo.x, mq.z - mo.z) < 0.5, "phone tap walks to the tapped point");
  await closeAll();
}

if (on("pan") || on("zoom")) {
  console.log("\n# pan and pinch zoom on a phone");
  const m = await open("드래그", { device: "iPhone 13" });
  await teleport(m, -17, 20);
  await settle(m, -17, 20);
  const t = await touch(m);
  const seq = (await order(m)).seq;
  await t.drag(195, 380, 195, 180); // above the thumb-joystick area (lower 40 %)
  await m.waitForTimeout(700);
  const p1 = await pan(m);
  check(Math.abs(p1.z) > 3 && (await order(m)).seq === seq, "one-finger drag pans the camera (no move order)", `pan z ${round(p1.z)}`);
  await m.waitForTimeout(400);
  check(!!(await m.$(".recenter")), "'내 위치로' button appears");
  await m.click(".recenter");
  await m.waitForTimeout(1500);
  const p2 = await pan(m);
  check(Math.hypot(p2.x, p2.z) < 0.1, "'내 위치로' brings the camera back");
  await t.pinch(195, 330, 260, 60);
  await m.waitForTimeout(600);
  await t.pinch(195, 330, 260, 60); // a second pinch: the limit is 8x
  await m.waitForTimeout(600);
  check((await zoom(m)) > 7.9, "pinching in zooms out to the 8x limit", `zoom ${round(await zoom(m), 2)}`);
  const before = await pan(m);
  await t.pinch(195, 330, 60, 260);
  await m.waitForTimeout(600);
  const after = await pan(m);
  await t.pinch(195, 330, 60, 260);
  await m.waitForTimeout(600);
  check((await zoom(m)) < 1.5 && Math.hypot(after.x - before.x, after.z - before.z) < 0.01, "spreading zooms back in without panning");
  await closeAll();
}

if (on("map")) {
  console.log("\n# minimap and full map");
  const p = await open("지도");
  const t0 = Date.now();
  await teleport(p, L.FLOOR_BY_ID.E2.cx - 10, 0);
  // the first visit to a floor builds it (and compiles its materials): slow under software rendering
  await p.waitForFunction(() => document.querySelector(".minimap-title")?.textContent.includes("본관 2층"), null, { timeout: 20000 }).catch(() => {});
  check((await p.textContent(".minimap-title")).includes("본관 2층"), "minimap follows the current floor", `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  await p.click(".minimap");
  await p.waitForSelector(".map-card");
  await p.click('.map-tabs button:has-text("서울대공원")');
  await p.waitForTimeout(300);
  check((await p.textContent(".map-head")).includes("서울대공원"), "full map switches to another zone");
  await p.keyboard.press("Escape");
  check(!(await p.$(".map-card")), "Esc closes the full map");
  await p.click(".minimap");
  await p.waitForSelector(".map-card");
  const sb = await p.locator(".map-shrink").boundingBox();
  const cb = await p.locator(".map-card").boundingBox();
  check(sb && cb && sb.x - cb.x < 40 && sb.y - cb.y < 40, "the ◀ 작게 button sits in the map's top-left corner", JSON.stringify(sb));
  await p.click(".map-shrink");
  check(!(await p.$(".map-card")), "◀ 작게 puts the map back small");
  await p.click(".minimap");
  await p.waitForSelector(".map-card");
  await p.click(".map-canvas"); // a tap in the middle of the map
  check(!(await p.$(".map-card")), "tapping the map itself puts it back small");
  await closeAll();
}

if (on("voice")) {
  console.log("\n# proximity voice (fake microphones)");
  const a = await open("말하기", { mic: true });
  const b = await open("듣기", { mic: true });
  await teleport(a, -20, 17);
  await teleport(b, -18, 17);
  await settle(a, -20, 17);
  await settle(b, -18, 17);
  await a.click(".voice-btn");
  await b.click(".voice-btn");
  // (WebRTC setup is slow when other test groups share the CPU)
  await b.waitForFunction(() => window.__mvVoice.debug().some((p) => p.state === "connected" && p.hasAudio), null, { timeout: 90000 });
  const aId = await selfId(a);
  // Measure only once the listener sees the speaker at the new spot (slow pages lag behind).
  // (and with the listener itself where it should be: parallel test groups slow every page down)
  const vol = async (x = -20, z = 17) => {
    if (x !== -20 || z !== 17) await teleport(a, x, z);
    await b.waitForFunction(([id, x, z]) => { const t = window.__mvDebug.remote(id); const me = window.__mvDebug.pos(); return t && Math.hypot(t.x - x, t.z - z) < 0.5 && Math.hypot(me.x + 18, me.z - 17) < 0.5; }, [aId, x, z], { timeout: 45000 }).catch(() => {});
    await b.waitForTimeout(900);
    return (await b.evaluate(() => window.__mvVoice.debug()))[0].volume;
  };
  check((await vol()) > 0.95, "2 m apart: full volume");
  const v10 = await vol(-8, 17);
  check(Math.abs(v10 - 0.46) < 0.05, "10 m apart: about half volume", `${v10}`);
  check((await vol(0, 26)) === 0, "20 m apart: silent");
  await closeAll();
}

if (on("cafe")) {
  console.log("\n# cafe: order, pick up, sit, sip, stand (server-decided, seen by others); customers, dogs");
  const shots = process.env.MV_SHOTS; // folder for screenshots (optional)
  const a = await open("카페손님");
  const b = await open("구경꾼");
  const c = L.CAFE;
  await teleport(a, P + c.order.x, c.order.z);
  await teleport(b, P + c.order.x + 2.5, c.order.z + 3);
  const actions = (p) => p.evaluate(() => window.__mvDebug.actions());
  await a.waitForFunction(() => window.__mvDebug.actions().includes("order"), null, { timeout: 30000 }).catch(() => {});
  check((await actions(a)).includes("order"), "cafe: at the counter the order button appears");
  await a.evaluate(() => window.__mvDebug.act("order"));
  await a.waitForSelector(".cafe-menu button[data-item='0']", { timeout: 30000 }); // slow software rendering
  await a.click(".cafe-menu button[data-item='0']");
  await a.waitForFunction(() => window.__mvDebug.actions().includes("pickup"), null, { timeout: 30000 }).catch(() => {});
  check((await actions(a)).includes("pickup"), "cafe: the drink is ready after the barista's time (pickup button)");
  await a.evaluate(() => window.__mvDebug.act("pickup"));
  const st = L.cafeStandSpot(0);
  await a.waitForTimeout(800);
  await teleport(a, P + st.x, st.z);
  await a.waitForFunction(() => window.__mvDebug.actions().includes("sit"), null, { timeout: 30000 }).catch(() => {});
  await a.evaluate(() => window.__mvDebug.act("sit"));
  const seat = L.CAFE_SEATS[0];
  await a.waitForFunction(([x, z]) => { const q = window.__mvDebug.pos(); return Math.hypot(q.x - x, q.z - z) < 0.05; }, [P + seat.x, seat.z], { timeout: 20000 }).catch(() => {});
  const ap = await pos(a);
  check(Math.hypot(ap.x - (P + seat.x), ap.z - seat.z) < 0.05, "cafe: sitting puts the player on the stool", `${round(ap.x - P)},${round(ap.z)}`);
  const aId = await selfId(a);
  await b.waitForFunction((id) => window.__mvDebug.cafe()[id]?.order?.stage === "placed", aId, { timeout: 20000 }).catch(() => {});
  check((await b.evaluate((id) => window.__mvDebug.cafe()[id], aId))?.order?.stage === "placed", "cafe: the other player sees the drink on the table");
  await a.evaluate(() => window.__mvDebug.act("sip"));
  await b.waitForFunction((id) => window.__mvDebug.cafe()[id]?.order?.left === 2, aId, { timeout: 20000 }).catch(() => {});
  check((await b.evaluate((id) => window.__mvDebug.cafe()[id], aId))?.order?.left === 2, "cafe: a sip is seen by the other player (2 left)");
  if (shots) {
    await a.waitForTimeout(700);
    await a.screenshot({ path: `${shots}/cafe-sip.png` });
    await b.screenshot({ path: `${shots}/cafe-other.png` });
  }
  await a.waitForTimeout(2500);
  await a.evaluate(() => window.__mvDebug.act("stand"));
  await a.waitForFunction(([x, z]) => { const q = window.__mvDebug.pos(); return Math.hypot(q.x - x, q.z - z) < 0.1; }, [P + st.x, st.z], { timeout: 20000 }).catch(() => {});
  const up = await pos(a);
  check(Math.hypot(up.x - (P + st.x), up.z - st.z) < 0.1, "cafe: standing up steps off beside the stool");
  check((await a.evaluate(() => window.__mvDebug.corrections())) === 0, "cafe: sitting / standing never triggers a server snap-back");
  // regular customers: same routine on both pages
  // (read both pages at once, a few times: a walking customer moves while a busy page answers)
  let na, nb, same = false;
  for (let k = 0; k < 6 && !same; k++) {
    [na, nb] = await Promise.all([a.evaluate(() => window.__mvDebug.npc(0)), b.evaluate(() => window.__mvDebug.npc(0))]);
    same = na.phase === nb.phase && Math.hypot(na.x - nb.x, na.z - nb.z) < 1.5;
    if (!same) await a.waitForTimeout(500);
  }
  check(same, "cafe customers: both players see 민지 at the same place", `${na.phase}/${nb.phase}`);
  if (shots) {
    // a wider look: the cafe with the barista, and the lake trail
    await teleport(b, P + 52, 50);
    await b.waitForTimeout(2500);
    await b.screenshot({ path: `${shots}/cafe-wide.png` });
  }
  await closeAll();
}

if (on("loops")) {
  console.log("\n# round trips: the lake loop train and a swan boat bring you back to where you got on");
  const a = await open("뱃놀이");
  for (const name of ["오리배", "호수 순환열차"]) {
    const i = L.PARK_RIDES.findIndex((r) => r.name === name);
    const [x0, x1, z0, z1] = L.PARK_RIDES[i].a.mat;
    await teleport(a, P + (x0 + x1) / 2, z1 + 1.2);
    await settle(a, P + (x0 + x1) / 2, z1 + 1.2);
    await a.keyboard.down("w");
    await a.waitForFunction(() => !!window.__mvDebug.rides()[window.__mvVoice.selfId], null, { timeout: 30000 }).catch(() => {});
    await a.keyboard.up("w");
    const r = (await rides(a))[await selfId(a)];
    const hud = await place(a);
    await a.waitForFunction(() => !window.__mvDebug.rides()[window.__mvVoice.selfId], null, { timeout: 120000 }).catch(() => {});
    await a.waitForTimeout(1000);
    const p = await pos(a);
    const land = L.PARK_RIDES[i].a.land;
    check(r?.ride === i && Math.hypot(p.x - (P + land[0]), p.z - land[1]) < 2.5, `${name}: board, go round, step off at the same stop`, `${hud} → ${(p.x - P).toFixed(1)},${p.z.toFixed(1)}`);
  }
  check((await a.evaluate(() => window.__mvDebug.corrections())) === 0, "round trips: the server never pulled the rider back");
  await closeAll();
}

if (on("joystick")) {
  console.log("\n# phone thumb joystick: appears where the thumb touches the lower screen, left or right");
  const m = await open("엄지", { device: "iPhone 13" });
  await teleport(m, -17, 20);
  await settle(m, -17, 20);
  const t = await touch(m);
  const vh = m.viewportSize().height;
  check(!!(await m.$(".joy-hint")) && !(await m.$(".joystick")), "before the first touch: a hint, no fixed joystick");
  for (const [side, x] of [["left", 80], ["right", 310]]) {
    const p0 = await pos(m);
    const y = vh - 110;
    const seen = t.hold(x, y, x, y - 45, 1500); // thumb pushed up (screen-forward)
    // a busy software-rendered page takes a moment to get the touch: wait for the joystick to show
    await m.waitForFunction(() => window.__mvDebug.joy().active && window.__mvDebug.joy().el, null, { timeout: 15000 }).catch(() => {});
    const box = await m.$eval(".joystick", (e) => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }).catch(() => null);
    await seen;
    await m.waitForTimeout(600);
    const p1 = await pos(m);
    check(box && Math.abs(box.x - x) < 6 && Math.abs(box.y - y) < 6 && p1.z < p0.z - 0.5, `${side} thumb: the joystick appears under it and walks forward`, `${JSON.stringify(box)} dz ${round(p1.z - p0.z)}`);
  }
  check(!(await m.$(".joystick")), "lifting the thumb hides the joystick");
  const before = await order(m);
  await t.tap(200, vh - 120); // a quick tap in the joystick area still walks there
  await m.waitForTimeout(400);
  check((await order(m)).seq === before.seq + 1, "a quick tap in the lower area is still tap-to-move");
  await closeAll();
}

if (on("museum")) {
  console.log("\n# museum: walk in from the park, see an artifact up close with its card, walk out");
  const a = await open("관람객");
  const door = L.ZONE_DOORS.find((d) => d.floor === "M1");
  await teleport(a, (door.mat.minX + door.mat.maxX) / 2, door.mat.maxZ + 1.4);
  await settle(a, (door.mat.minX + door.mat.maxX) / 2, door.mat.maxZ + 1.4);
  await walkUntil(a, "w", (p) => p.x < 2300, 15000);
  await a.waitForTimeout(1500);
  check((await place(a)).includes("국립중앙박물관"), "stepping on the park's museum mat enters the museum", await place(a));
  const f = L.FLOOR_BY_ID.M1;
  const room = f.rooms.find((r) => r.name === "사유의 방");
  await teleport(a, f.cx + (room.minX + room.maxX) / 2 - 0.8, (room.minZ + room.maxZ) / 2);
  await a.waitForSelector(".museum-card", { timeout: 20000 }).catch(() => {});
  const card = await a.$eval(".museum-card", (e) => e.textContent).catch(() => "");
  check(card.includes("반가사유상") && card.includes("공공누리") && card.includes("국보"), "next to an artifact: its card (name, facts, source)", card.slice(0, 60));
  check(!!(await a.$(".museum-view canvas")), "the card has a 3D close-up to turn");
  await a.click(".museum-expand");
  await a.waitForSelector(".museum-full canvas", { timeout: 10000 }).catch(() => {});
  check(!!(await a.$(".museum-full canvas")), "⛶ 크게 보기 opens the 3D close-up over the whole screen");
  await a.waitForFunction(() => !!window.__mvCloseUp?.big, null, { timeout: 30000 }).catch(() => {});
  await a.waitForTimeout(1500);
  const d0 = await a.evaluate(() => window.__mvCloseUp.big());
  const vb = await a.locator(".museum-full .museum-view").boundingBox();
  await a.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2);
  for (let i = 0; i < 6; i++) (await a.mouse.wheel(0, -200), await a.waitForTimeout(150));
  await a.waitForTimeout(1200);
  const d1 = await a.evaluate(() => window.__mvCloseUp.big());
  check(d1 < d0 * 0.8, "the big view zooms in (wheel / two fingers)", `${d0.toFixed(2)} → ${d1.toFixed(2)}`);
  await a.click(".museum-full-close");
  check(!(await a.$(".museum-full")), "✕ 닫기 goes back to the card");
  await a.waitForFunction(() => performance.getEntriesByType("resource").filter((r) => r.name.includes("/models/museum/")).length >= 9, null, { timeout: 60000 }).catch(() => {});
  const models = await a.evaluate(() => performance.getEntriesByType("resource").filter((r) => r.name.includes("/models/museum/")).length);
  check(models >= 9, "the galleries load the 3D scans", `${models} files`);
  const ex = L.PORTALS.find((p) => p.from === "M1" && p.kind === "exit");
  await teleport(a, (ex.minX + ex.maxX) / 2, ex.minZ - 1.2);
  await settle(a, (ex.minX + ex.maxX) / 2, ex.minZ - 1.2);
  await walkUntil(a, "s", (p) => p.x > 2300, 15000);
  await a.waitForTimeout(1500);
  check((await place(a)).includes("서울대공원"), "the exit leads back to the park", await place(a));
  // the second gate on the school field, and the hall's mat back to the field
  const sd = L.ZONE_DOORS.find((d) => d.floor === "M1" && d.from === "outdoor");
  await teleport(a, (sd.mat.minX + sd.mat.maxX) / 2, sd.mat.maxZ + 1.4);
  await settle(a, (sd.mat.minX + sd.mat.maxX) / 2, sd.mat.maxZ + 1.4);
  await walkUntil(a, "w", (p) => p.x > 2000, 15000);
  await a.waitForTimeout(1500);
  check((await place(a)).includes("국립중앙박물관"), "the museum gate on the school field enters the museum", await place(a));
  await teleport(a, (sd.back.minX + sd.back.maxX) / 2, sd.back.minZ - 1.2);
  await settle(a, (sd.back.minX + sd.back.maxX) / 2, sd.back.minZ - 1.2);
  await walkUntil(a, "s", (p) => p.x < 1000, 15000);
  await a.waitForTimeout(1500);
  const back = await pos(a);
  check(back.x < 100 && Math.hypot(back.x - sd.out.x, back.z - sd.out.z) < 3, "the hall mat back to the field leads there", `${back.x.toFixed(1)},${back.z.toFixed(1)}`);
  await closeAll();
}

if (on("toon")) {
  console.log("\n# avatar styles (realistic / webtoon / cute / retro, per viewer, remembered) and clothes picked on joining");
  const style = (p) => p.evaluate(() => window.__mvDebug.style());
  // b picks a dress and a beret on the join screen
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 700 } });
  const b = await ctx.newPage();
  b.errors = [];
  b.on("pageerror", (err) => b.errors.push(err.message));
  pages.push(b);
  await b.goto(PAGE, { timeout: 90000 });
  await b.fill("#nick", "원피스");
  await b.click("[data-gender='f']");
  for (const [slot, part] of [["head", "Formal"], ["top", "Formal"], ["legs", "Formal"], ["feet", "Suit"]]) await b.click(`[data-slot='${slot}'][data-part='${part}']`);
  check(await b.isVisible(".join-preview canvas"), "the join screen shows a 3D preview of the avatar");
  await b.click("button.primary");
  await b.waitForSelector(".minimap", { timeout: 60000 });
  const a = await open("관찰");
  const bId = await selfId(b);
  const seen = await a.evaluate((id) => window.__mvDebug.players?.()[id]?.outfit ?? null, bId);
  check(seen?.gender === "f" && seen?.head === "Formal" && seen?.top === "Formal" && seen?.feet === "Suit", "clothes picked on the join screen are what others see", JSON.stringify(seen));
  check((await style(a)) === "real" && (await a.textContent(".toon-btn")).includes("사실적"), "realistic avatars by default");
  const face = await a.evaluate(() => (window.__mvHumans || []).slice(-1)[0]?.head?.children.filter((c) => c.name === "eye" || c.name === "mouth").length ?? 0);
  check(face === 3, "avatars have drawn eyes and a mouth", `${face}`);
  const zmin = await a.evaluate(async () => {
    for (let i = 0; i < 30; i++) document.querySelector("canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: -500, bubbles: true, cancelable: true }));
    return window.__mvDebug.view().zoom;
  });
  check(zmin < 0.2, "the wheel zooms in close (faces and clothes)", `${zmin}`);
  await a.evaluate(() => { for (let i = 0; i < 30; i++) document.querySelector("canvas").dispatchEvent(new WheelEvent("wheel", { deltaY: 300, bubbles: true, cancelable: true })); });
  const parts = await a.evaluate(() => {
    const h = (window.__mvHumans || []).slice(-1)[0];
    const names = new Set();
    h?.scene.traverse((o) => o.isSkinnedMesh && !o.name.endsWith("-ink") && names.add(o.parent.name.replace(/_\d+$/, "")));
    return [...names];
  });
  check(parts.length === 4 && ["_head", "_top", "_legs", "_feet"].every((s) => parts.some((n) => n.endsWith(s))), "an avatar wears exactly one head, top, legs and shoes", parts.join(" "));
  await a.click(".toon-btn");
  await a.waitForTimeout(800);
  check((await style(a)) === "toon" && (await a.textContent(".toon-btn")).includes("웹툰"), "the button switches to webtoon");
  await a.click(".toon-btn");
  await a.waitForTimeout(800);
  check((await style(a)) === "cute" && (await a.textContent(".toon-btn")).includes("애니풍"), "and then to cute anime style");
  const head = await a.evaluate(() => (window.__mvHumans || []).slice(-1)[0]?.head?.scale.x ?? 0);
  check(head > 1.3, "cute style: big round heads", `${head}`);
  await a.click(".toon-btn");
  await a.waitForTimeout(800);
  check((await style(a)) === "retro" && (await a.textContent(".toon-btn")).includes("레트로"), "and then to retro anime style");
  check((await style(b)) === "real", "styles are per viewer (the other player still sees realistic)");
  await a.reload();
  await a.fill("#nick", "관찰2");
  await a.click("button.primary");
  await a.waitForSelector(".minimap", { timeout: 60000 });
  check((await style(a)) === "retro", "the style is remembered after reloading");
  // (right after joining the page is busy building everyone: press the button without waiting for it to settle)
  await a.evaluate(() => document.querySelector(".toon-btn").click());
  await a.waitForFunction(() => window.__mvDebug.style() === "real", null, { timeout: 30000 }).catch(() => {});
  check((await style(a)) === "real", "and cycles back to realistic");
  await closeAll();
}

if (on("viewpad")) {
  console.log("\n# view pad: turn, tilt, zoom, slide and reset the camera with the corner buttons");
  const a = await open("카메라");
  await teleport(a, -14, 18);
  await settle(a, -14, 18);
  const v = () => a.evaluate(() => window.__mvDebug.view());
  const hold = async (sel, ms) => {
    const b = await a.locator(`[data-vp="${sel}"]`).boundingBox();
    await a.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await a.mouse.down();
    await a.waitForTimeout(ms);
    await a.mouse.up();
    await a.waitForTimeout(300);
  };
  await hold("yaw+", 1500);
  await hold("pitch+", 1200);
  await hold("zoom+", 1200);
  const v1 = await v();
  check(v1.yaw > 0.1 && v1.pitch > 0.05 && v1.zoom > 1.05, "holding turn / tilt / zoom-out buttons changes the camera", JSON.stringify(v1));
  const p0 = await pos(a);
  await a.keyboard.down("w");
  await a.waitForTimeout(1200);
  await a.keyboard.up("w");
  await a.waitForTimeout(400);
  const p1 = await pos(a);
  const dx = p1.x - p0.x, dz = p1.z - p0.z, d = Math.hypot(dx, dz);
  const fx = -Math.sin(v1.yaw), fz = -Math.cos(v1.yaw);
  check(d > 0.5 && (dx * fx + dz * fz) / d > 0.9, "after turning, W walks towards where the camera looks", `${dx.toFixed(2)},${dz.toFixed(2)} vs ${fx.toFixed(2)},${fz.toFixed(2)}`);
  await hold("panX+", 1000);
  const pn = await pan(a);
  check(Math.hypot(pn.x, pn.z) > 0.5, "the arrow buttons slide the view", JSON.stringify(pn));
  await a.click(".vp-reset");
  await a.waitForTimeout(2500);
  const v2 = await v();
  const pn2 = await pan(a);
  check(v2.yaw === 0 && v2.pitch === 0 && v2.zoom === 1 && Math.hypot(pn2.x, pn2.z) < 0.3, "⌖ puts the camera back as it was", JSON.stringify({ ...v2, ...pn2 }));
  await closeAll();
}

for (const p of pages) if (p.errors.length) check(false, "page errors", p.errors.join("; "));
await browser.close();
done();
