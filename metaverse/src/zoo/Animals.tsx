// Zoo animals built from rounded parts: painted coats (giraffe patches, zebra stripes), eyes, tails, and
// simple life — they wander their pen, slow down and stop now and then (heads down to graze), legs swing
// while they walk, penguins waddle, rabbits hop, the flamingos stand on one leg when they stop.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { V3 } from "../parts";

export type AnimalKind = "giraffe" | "elephant" | "lion" | "zebra" | "penguin" | "flamingo" | "rabbit";
export type PenSpec = { name: string; rect: [number, number, number, number]; animal: AnimalKind; count: number };

const SPHERE = new THREE.SphereGeometry(0.5, 22, 16);
const LIMB = new THREE.CylinderGeometry(0.5, 0.42, 1, 12);
const CONE = new THREE.ConeGeometry(0.5, 1, 10);

// ---- painted coats (canvas textures, drawn once)
const coats = new Map<string, THREE.Texture>();
function coat(kind: "giraffe" | "zebra" | "zebraLeg") {
  const hit = coats.get(kind);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 128;
  const g = c.getContext("2d")!;
  let s = 11;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  if (kind === "giraffe") {
    g.fillStyle = "#f3dca4";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#a8642a";
    for (let i = 0; i < 70; i++) {
      // irregular rounded patches with pale lines between them
      const x = (i % 14) * 18.3 + rnd() * 6;
      const y = Math.floor(i / 14) * 26 + rnd() * 6;
      g.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const r = 6 + rnd() * 3;
        g.lineTo(x + 8 + Math.cos(a) * r, y + 11 + Math.sin(a) * r * 1.2);
      }
      g.closePath();
      g.fill();
    }
  } else {
    g.fillStyle = "#f6f6f2";
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = "#1c1c1e";
    // stripes running top to bottom round the body, wavy and tapering
    const n = kind === "zebra" ? 22 : 14;
    for (let i = 0; i < n; i++) {
      const x0 = (i / n) * 256;
      const w = (256 / n) * (0.38 + rnd() * 0.12);
      g.beginPath();
      for (let y = 0; y <= 128; y += 8) g.lineTo(x0 + Math.sin(y * 0.08 + i) * 3, y);
      for (let y = 128; y >= 0; y -= 8) g.lineTo(x0 + w * (0.6 + 0.4 * Math.sin((y / 128) * Math.PI)) + Math.sin(y * 0.08 + i) * 3, y);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  coats.set(kind, t);
  return t;
}

const mats = new Map<string, THREE.Material>();
function mat(c: string, map?: THREE.Texture) {
  const key = c + (map ? map.uuid : "");
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new THREE.MeshStandardMaterial({ color: map ? "#ffffff" : c, map, roughness: 0.82 })));
  return m;
}

/** A rounded part: tall thin ones (legs, necks, trunks) as tapered cylinders, the rest as ellipsoids. */
function Soft({ p, s, c, map, r, cone }: { p: V3; s: V3; c: string; map?: THREE.Texture; r?: V3; cone?: boolean }) {
  const limb = !cone && s[1] > 1.8 * Math.max(s[0], s[2]);
  return <mesh position={p} rotation={r ?? [0, 0, 0]} scale={limb || cone ? s : [s[0] * 1.08, s[1] * 1.08, s[2] * 1.05]} geometry={cone ? CONE : limb ? LIMB : SPHERE} material={mat(c, map)} castShadow />;
}
const Eyes = ({ y, z, x = 0.12, r = 0.05 }: { y: number; z: number; x?: number; r?: number }) => (
  <>
    {[-x, x].map((ex) => (
      <Soft key={ex} p={[ex, y, z]} s={[r, r, r]} c="#151515" />
    ))}
  </>
);
/** A leg hinged at the hip (so it can swing), with a darker hoof / foot. Named "leg" for the walk cycle. */
function Leg({ x, z, top, r, c, foot, phase, map }: { x: number; z: number; top: number; r: number; c: string; foot: string; phase: number; map?: THREE.Texture }) {
  return (
    <group position={[x, top, z]} name="leg" userData={{ phase }}>
      <Soft p={[0, -top / 2, 0]} s={[r, top, r]} c={c} map={map} />
      <Soft p={[0, -top + 0.04, 0.02]} s={[r * 1.15, 0.09, r * 1.35]} c={foot} />
    </group>
  );
}
/** Four legs: front pair at +z. Diagonal pairs swing together (a walk). */
const Legs = ({ dx, dz, top, r, c, foot, map }: { dx: number; dz: number; top: number; r: number; c: string; foot: string; map?: THREE.Texture }) => (
  <>
    <Leg x={-dx} z={dz} top={top} r={r} c={c} foot={foot} phase={0} map={map} />
    <Leg x={dx} z={-dz} top={top} r={r} c={c} foot={foot} phase={0} map={map} />
    <Leg x={dx} z={dz} top={top} r={r} c={c} foot={foot} phase={Math.PI} map={map} />
    <Leg x={-dx} z={-dz} top={top} r={r} c={c} foot={foot} phase={Math.PI} map={map} />
  </>
);

function Animal({ kind }: { kind: AnimalKind }) {
  switch (kind) {
    case "giraffe": {
      const spots = coat("giraffe");
      return (
        <>
          <Soft p={[0, 1.75, 0]} s={[0.85, 0.85, 1.7]} c="#f3dca4" map={spots} />
          <Legs dx={0.28} dz={0.58} top={1.45} r={0.14} c="#f3dca4" foot="#4a3020" map={spots} />
          {/* the neck leans forward from the shoulders; head and ears on a group that dips to graze */}
          <group name="neck" position={[0, 2.0, 0.62]}>
            <Soft p={[0, 1.0, 0.25]} r={[0.25, 0, 0]} s={[0.28, 2.1, 0.32]} c="#f3dca4" map={spots} />
            <group position={[0, 2.05, 0.5]}>
              <Soft p={[0, 0, 0.12]} s={[0.32, 0.32, 0.62]} c="#f3dca4" />
              <Soft p={[0, -0.05, 0.42]} s={[0.24, 0.22, 0.24]} c="#c9a774" />
              <Eyes y={0.08} z={0.12} x={0.15} />
              {[-0.09, 0.09].map((x) => (
                <Soft key={x} p={[x, 0.26, -0.05]} s={[0.05, 0.22, 0.05]} c="#6b4423" />
              ))}
              {[-0.18, 0.18].map((x) => (
                <Soft key={x} p={[x * 1.3, 0.12, -0.08]} r={[0, 0, x > 0 ? -1.1 : 1.1]} s={[0.06, 0.2, 0.1]} c="#e8c98a" />
              ))}
            </group>
            <Soft p={[0, 1.0, 0.05]} r={[0.25, 0, 0]} s={[0.06, 2.0, 0.1]} c="#7a4a22" />
          </group>
          <Soft p={[0, 1.6, -0.95]} r={[-0.5, 0, 0]} s={[0.05, 0.8, 0.05]} c="#e3c48a" />
          <Soft p={[0, 1.22, -1.15]} s={[0.1, 0.18, 0.1]} c="#3b2a1d" />
        </>
      );
    }
    case "elephant":
      return (
        <>
          <Soft p={[0, 1.55, 0]} s={[1.65, 1.5, 2.5]} c="#8d99ae" />
          <Legs dx={0.55} dz={0.8} top={0.95} r={0.5} c="#7d8597" foot="#5c6370" />
          <group name="neck" position={[0, 1.75, 1.3]}>
            <Soft p={[0, 0.15, 0.25]} s={[1.05, 1.05, 0.9]} c="#8d99ae" />
            {/* trunk: three segments curling down */}
            <Soft p={[0, -0.25, 0.75]} r={[0.35, 0, 0]} s={[0.32, 0.7, 0.32]} c="#7d8597" />
            <Soft p={[0, -0.8, 0.92]} r={[0.1, 0, 0]} s={[0.25, 0.6, 0.25]} c="#7d8597" />
            <Soft p={[0, -1.18, 1.02]} r={[-0.5, 0, 0]} s={[0.2, 0.35, 0.2]} c="#7d8597" />
            {[-1, 1].map((sx) => (
              <group key={sx}>
                <Soft p={[sx * 0.62, 0.25, 0.05]} r={[0, sx * 0.35, 0]} s={[0.12, 1.0, 0.85]} c="#9aa4b7" />
                <Soft p={[sx * 0.2, -0.4, 0.72]} r={[1.1, 0, sx * -0.2]} s={[0.07, 0.5, 0.07]} c="#f5f0e1" cone />
              </group>
            ))}
            <Eyes y={0.32} z={0.66} x={0.34} r={0.06} />
          </group>
          <Soft p={[0, 1.55, -1.3]} r={[-0.4, 0, 0]} s={[0.07, 0.7, 0.07]} c="#7d8597" />
        </>
      );
    case "lion":
      return (
        <>
          <Soft p={[0, 0.85, 0]} s={[0.78, 0.7, 1.65]} c="#d9a66b" />
          <Legs dx={0.24} dz={0.58} top={0.62} r={0.2} c="#cf9a5e" foot="#b07a44" />
          <group name="neck" position={[0, 1.05, 0.82]}>
            {/* mane: a ring of tufts round the head */}
            {Array.from({ length: 10 }, (_, k) => {
              const a = (k / 10) * Math.PI * 2;
              return <Soft key={k} p={[Math.cos(a) * 0.36, 0.1 + Math.sin(a) * 0.36, 0.05]} s={[0.36, 0.36, 0.3]} c={k % 2 ? "#8a5530" : "#9c6644"} />;
            })}
            <Soft p={[0, 0.1, 0.2]} s={[0.5, 0.5, 0.45]} c="#dcae74" />
            <Soft p={[0, 0, 0.45]} s={[0.24, 0.2, 0.2]} c="#e8c294" />
            <Soft p={[0, 0.04, 0.55]} s={[0.08, 0.06, 0.04]} c="#4a2c1d" />
            <Eyes y={0.2} z={0.4} x={0.12} />
          </group>
          <Soft p={[0, 0.95, -1.05]} r={[-0.9, 0, 0]} s={[0.06, 0.8, 0.06]} c="#cf9a5e" />
          <Soft p={[0, 1.25, -1.35]} s={[0.15, 0.15, 0.15]} c="#6b4226" />
        </>
      );
    case "zebra": {
      const stripes = coat("zebra");
      return (
        <>
          <Soft p={[0, 1.05, 0]} s={[0.72, 0.72, 1.55]} c="#f6f6f2" map={stripes} />
          <Legs dx={0.22} dz={0.55} top={0.85} r={0.14} c="#f6f6f2" foot="#1c1c1e" map={coat("zebraLeg")} />
          <group name="neck" position={[0, 1.25, 0.72]}>
            <Soft p={[0, 0.3, 0.18]} r={[0.6, 0, 0]} s={[0.26, 0.75, 0.36]} c="#f6f6f2" map={stripes} />
            <Soft p={[0, 0.65, 0.12]} r={[0.6, 0, 0]} s={[0.06, 0.7, 0.14]} c="#1c1c1e" />
            <group position={[0, 0.62, 0.48]}>
              <Soft p={[0, 0, 0.12]} r={[0.5, 0, 0]} s={[0.26, 0.28, 0.6]} c="#f6f6f2" map={stripes} />
              <Soft p={[0, -0.14, 0.4]} s={[0.2, 0.18, 0.18]} c="#2a2a2c" />
              <Eyes y={0.1} z={0.08} x={0.13} />
              {[-0.08, 0.08].map((x) => (
                <Soft key={x} p={[x, 0.22, -0.1]} r={[-0.3, 0, 0]} s={[0.07, 0.2, 0.05]} c="#f6f6f2" cone />
              ))}
            </group>
          </group>
          <Soft p={[0, 1.05, -0.9]} r={[-0.3, 0, 0]} s={[0.05, 0.6, 0.05]} c="#f6f6f2" />
          <Soft p={[0, 0.78, -0.98]} s={[0.08, 0.16, 0.08]} c="#1c1c1e" />
        </>
      );
    }
    case "penguin":
      return (
        <group name="waddle">
          <Soft p={[0, 0.38, 0]} s={[0.42, 0.72, 0.38]} c="#1f2428" />
          <Soft p={[0, 0.34, 0.1]} s={[0.32, 0.58, 0.2]} c="#ffffff" />
          <Soft p={[0, 0.78, 0.02]} s={[0.3, 0.28, 0.28]} c="#1f2428" />
          <Soft p={[0, 0.76, 0.15]} s={[0.1, 0.08, 0.16]} c="#f4a261" />
          {[-0.08, 0.08].map((x) => (
            <Soft key={x} p={[x * 1.3, 0.82, 0.12]} s={[0.04, 0.04, 0.04]} c="#ffffff" />
          ))}
          {[-1, 1].map((sx) => (
            <Soft key={sx} p={[sx * 0.24, 0.45, 0]} r={[0, 0, sx * 0.25]} s={[0.06, 0.38, 0.14]} c="#1f2428" />
          ))}
          {[-0.09, 0.09].map((x) => (
            <Soft key={x} p={[x, 0.02, 0.06]} s={[0.1, 0.04, 0.16]} c="#f4a261" />
          ))}
        </group>
      );
    case "flamingo":
      return (
        <>
          <Soft p={[0, 1.22, 0]} s={[0.34, 0.34, 0.62]} c="#ff8fab" />
          <Soft p={[0, 1.25, -0.32]} r={[-0.3, 0, 0]} s={[0.22, 0.12, 0.3]} c="#ff6b95" />
          {/* one leg folds up when it stands still */}
          <Soft p={[0.06, 0.55, 0]} s={[0.04, 1.1, 0.04]} c="#ff5d8f" />
          <group name="foldLeg" position={[-0.06, 1.1, 0]}>
            <Soft p={[0, -0.27, 0]} s={[0.04, 0.55, 0.04]} c="#ff5d8f" />
            <Soft p={[0, -0.82, 0]} s={[0.04, 0.55, 0.04]} c="#ff5d8f" />
          </group>
          {/* S-shaped neck, then the head with a hooked dark-tipped bill */}
          <group name="neck" position={[0, 1.35, 0.25]}>
            <Soft p={[0, 0.15, 0.06]} r={[0.5, 0, 0]} s={[0.07, 0.36, 0.07]} c="#ff8fab" />
            <Soft p={[0, 0.42, 0.06]} r={[-0.4, 0, 0]} s={[0.07, 0.34, 0.07]} c="#ff8fab" />
            <Soft p={[0, 0.66, 0.12]} s={[0.13, 0.12, 0.18]} c="#ff8fab" />
            <Soft p={[0, 0.6, 0.27]} r={[1.9, 0, 0]} s={[0.05, 0.16, 0.05]} c="#2b2b2b" cone />
            <Eyes y={0.68} z={0.16} x={0.05} r={0.025} />
          </group>
        </>
      );
    default:
      return (
        <group name="hop">
          <Soft p={[0, 0.22, -0.02]} s={[0.36, 0.32, 0.5]} c="#f6f4ee" />
          <Soft p={[0, 0.4, 0.2]} s={[0.26, 0.25, 0.26]} c="#f6f4ee" />
          <Soft p={[0, 0.37, 0.33]} s={[0.05, 0.04, 0.03]} c="#ff9fb2" />
          <Eyes y={0.44} z={0.29} x={0.08} r={0.03} />
          {[-0.06, 0.06].map((x) => (
            <group key={x}>
              <Soft p={[x, 0.64, 0.17]} r={[-0.2, 0, x * 2]} s={[0.07, 0.3, 0.04]} c="#f6f4ee" />
              <Soft p={[x, 0.64, 0.185]} r={[-0.2, 0, x * 2]} s={[0.04, 0.22, 0.02]} c="#ffc8dd" />
            </group>
          ))}
          <Soft p={[0, 0.25, -0.28]} s={[0.12, 0.12, 0.12]} c="#ffffff" />
        </group>
      );
  }
}

const SPEED: Record<AnimalKind, number> = { giraffe: 0.09, elephant: 0.06, lion: 0.08, zebra: 0.11, penguin: 0.2, flamingo: 0.07, rabbit: 0.25 };
const STRIDE: Record<AnimalKind, number> = { giraffe: 3, elephant: 2.4, lion: 4, zebra: 4.5, penguin: 6, flamingo: 3, rabbit: 6 };

/** The animals of one pen: each walks its own loop, easing to a stop now and then (grazing). */
export function PenAnimals({ pen }: { pen: PenSpec }) {
  const refs = useRef<(THREE.Group | null)[]>([]);
  const parts = useRef<{ legs: THREE.Object3D[]; neck?: THREE.Object3D; waddle?: THREE.Object3D; hop?: THREE.Object3D; fold?: THREE.Object3D }[]>([]);
  const [x0, x1, z0, z1] = pen.rect;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const rx = (x1 - x0) / 2 - 1.6;
  const rz = (z1 - z0) / 2 - 1.6;
  const w = useMemo(() => Array.from({ length: pen.count }, (_, i) => 0.18 + ((i * 37) % 10) / 100), [pen.count]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const sp = SPEED[pen.animal];
    refs.current.forEach((g, i) => {
      if (!g) return;
      let q = parts.current[i];
      if (!q) {
        q = parts.current[i] = { legs: [] };
        g.traverse((o) => {
          if (o.name === "leg") q!.legs.push(o);
          else if (o.name === "neck") q!.neck = o;
          else if (o.name === "waddle") q!.waddle = o;
          else if (o.name === "hop") q!.hop = o;
          else if (o.name === "foldLeg") q!.fold = o;
        });
      }
      // progress along the loop: d/dt = sp · (1 + cos) → walks, slows, stops, walks again
      const ph = i * 2.1;
      const a = sp * (t + Math.sin(t * w[i] + ph) / w[i]) + (i * Math.PI * 2) / pen.count;
      const moving = (1 + Math.cos(t * w[i] + ph)) / 2; // 0 = standing still … 1 = walking
      const r = 0.45 + 0.4 * Math.sin(i * 1.7);
      const step = t * STRIDE[pen.animal];
      g.position.set(cx + Math.cos(a) * rx * r, 0, cz + Math.sin(a) * rz * r);
      g.rotation.y = -a; // face along the path
      for (const l of q.legs) l.rotation.x = Math.sin(step + (l.userData.phase as number)) * 0.42 * moving;
      // standing still: heads go down to graze (the flamingo tucks a leg up instead)
      if (q.neck) q.neck.rotation.x = pen.animal === "flamingo" ? 0.15 * (1 - moving) : (1 - moving) * (pen.animal === "giraffe" ? 0.5 : pen.animal === "lion" ? 0.15 : 0.6);
      if (q.fold) q.fold.rotation.x = (1 - moving) * -1.6;
      if (q.waddle) q.waddle.rotation.z = Math.sin(step) * 0.14 * moving;
      if (q.hop) q.hop.position.y = Math.abs(Math.sin(step * 0.5 + i)) * 0.22 * moving;
    });
  });
  return (
    <>
      {Array.from({ length: pen.count }, (_, i) => (
        <group key={i} ref={(el) => (refs.current[i] = el)} scale={pen.animal === "elephant" ? 1.1 : 1}>
          <Animal kind={pen.animal} />
        </group>
      ))}
    </>
  );
}
