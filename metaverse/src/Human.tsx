// Animated people for every avatar, built from Quaternius' CC0 modular characters
// (public/models/avatars/{male,female}.glb, see scripts/avatars): one skeleton per body type, and the
// head (face + hair), top, legs and shoes picked on the join screen, each from one of the pack's
// characters. The top takes the player's colour. On the face: drawn eyes that blink and a mouth.
// Poses the clips don't have (sitting, holding / drinking a cup) aim the limb bones at directions in
// the body's own frame, so they work on any humanoid rig.
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ARM, hands, type ArmPose, type Aim } from "./hands";
import { inkOutline, rampFor, useAvatarStyle, type AvatarStyle } from "./toon";
import { seededOutfit } from "../shared/outfits.js";
import type { Outfit } from "./types";

const KIT_URL = { m: "/models/avatars/male.glb", f: "/models/avatars/female.glb" } as const;
const HEIGHT = 1.75; // metres, same as the old capsule avatar
const WALK_SPEED = 1.6; // m/s the walk clip looks right at
const RUN_SPEED = 4.2; // m/s the run clip looks right at
const SIT_DROP = 0.5; // metres the seated body is lowered

const withMeshopt = (l: GLTFLoader) => {
  l.setMeshoptDecoder(MeshoptDecoder);
};

type Props = {
  color: string;
  /** stable per player (their id): eye colour, and the avatar when none was picked */
  seed?: string;
  /** true while seated on a ride / a chair: play idle whatever the speed */
  riding?: () => boolean;
  /** right-arm pose (carrying / drinking), blended on top of the clips */
  arm?: () => ArmPose | null;
  /** publish the right hand's world position under this key (see hands.ts) */
  hand?: string;
  /** avatar picked on the join screen (shared/outfits.js) */
  outfit?: Partial<Outfit> | null;
  fallback: ReactNode;
};

export default function Human(props: Props) {
  return (
    <Suspense fallback={props.fallback}>
      <HumanModel {...props} />
    </Suspense>
  );
}

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;
const IRIS = ["#4a2f1d", "#2f5d8a", "#3d6b3a", "#5b3a22", "#222222"];
const isSkin = (n: string) => /skin/i.test(n);

/** The style's version of one of the model's flat-coloured materials. */
function styled(src: THREE.MeshStandardMaterial, style: AvatarStyle, tint?: THREE.Color) {
  const c = src.color.clone();
  if (tint) c.lerp(tint, 0.75);
  if (style === "cute") c.lerp(new THREE.Color("#ffffff"), 0.1);
  if (style === "retro") c.lerp(new THREE.Color("#f3d9b0"), 0.14);
  const m =
    style === "real"
      ? new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0, flatShading: false })
      : new THREE.MeshToonMaterial({ color: c.multiplyScalar(style === "cute" ? 1.08 : style === "retro" ? 1.12 : 1.18), gradientMap: rampFor(style) });
  m.name = src.name;
  return m;
}

/** Canvas-drawn eyes (white, iris, pupil, highlight) and mouths, per style. */
const faceTex = new Map<string, THREE.CanvasTexture>();
function eyeTexture(style: AvatarStyle, iris: string) {
  const key = `eye-${style}-${iris}`;
  let t = faceTex.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const line = style === "real" ? "#3a2a22" : style === "cute" ? "#4a2e20" : "#151515";
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.ellipse(32, 32, 26, style === "real" ? 20 : 27, 0, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = style === "retro" ? 6 : style === "real" ? 3 : 4;
  g.strokeStyle = line;
  g.stroke();
  const ir = style === "retro" ? 9 : style === "cute" ? 15 : 13;
  g.fillStyle = style === "retro" ? "#111111" : iris;
  g.beginPath();
  g.arc(32, 34, ir, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#0d0d0d";
  g.beginPath();
  g.arc(32, 34, ir * 0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.arc(38, 27, style === "cute" ? 6 : 4, 0, Math.PI * 2);
  g.fill();
  if (style === "cute") {
    g.beginPath();
    g.arc(26, 40, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  faceTex.set(key, t);
  return t;
}
function mouthTexture(style: AvatarStyle) {
  const key = `mouth-${style}`;
  let t = faceTex.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 32;
  const g = c.getContext("2d")!;
  g.strokeStyle = style === "real" ? "#8a3b3b" : style === "cute" ? "#a8434a" : style === "retro" ? "#2b1a10" : "#4a1a1a";
  g.lineWidth = style === "retro" ? 6 : 4;
  g.lineCap = "round";
  g.beginPath();
  g.arc(32, 2, 18, Math.PI * 0.18, Math.PI * 0.82); // a smile
  g.stroke();
  if (style === "cute") {
    g.fillStyle = "rgba(255,140,150,0.55)";
    for (const x of [6, 58]) {
      g.beginPath();
      g.arc(x, 8, 6, 0, Math.PI * 2);
      g.fill();
    }
  }
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  faceTex.set(key, t);
  return t;
}

type Rig = {
  head?: THREE.Bone;
  arm: { R: Limb; L: Limb };
  leg: { R: Limb; L: Limb };
  wristR?: THREE.Bone;
  fingerR?: THREE.Bone;
};
type Limb = { up?: THREE.Bone; low?: THREE.Bone; end?: THREE.Bone; side: number };

const V1 = new THREE.Vector3();
const V2 = new THREE.Vector3();
const Q1 = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const Q3 = new THREE.Quaternion();
const BODYQ = new THREE.Quaternion();
/**
 * Turn `bone` (blend weight w) so the line to `child` points along `dir` (the body's frame: x = the
 * limb's outward side, y up, z forward), on top of what the clip set this frame.
 */
function aim(bone: THREE.Bone | undefined, child: THREE.Bone | undefined, dir: number[], side: number, w: number) {
  if (!bone || !child || w <= 0) return;
  bone.updateWorldMatrix(true, false);
  child.updateWorldMatrix(false, false);
  const from = V1.setFromMatrixPosition(child.matrixWorld).sub(V2.setFromMatrixPosition(bone.matrixWorld)).normalize();
  const to = V2.set(dir[0] * side, dir[1], dir[2]).normalize().applyQuaternion(BODYQ);
  Q1.setFromUnitVectors(from, to); // world-space swing
  bone.getWorldQuaternion(Q2);
  Q3.copy(Q1).multiply(Q2); // the bone's wanted world rotation
  bone.parent!.getWorldQuaternion(Q2).invert();
  Q3.premultiply(Q2); // back to the parent's frame
  bone.quaternion.slerp(Q3, w);
  bone.updateWorldMatrix(false, true);
}
function pose(limb: Limb, a: Aim, w: number) {
  aim(limb.up, limb.low, a.up, limb.side, w);
  aim(limb.low, limb.end, a.low, limb.side, w);
}

function HumanModel({ color, riding, arm, hand, seed = "", outfit }: Props) {
  const o: Outfit = useMemo(() => {
    const fill = seededOutfit(seed) as Outfit;
    return outfit?.gender && outfit.head ? { ...fill, ...outfit } as Outfit : fill;
  }, [outfit, seed]);
  const kit = useLoader(GLTFLoader, KIT_URL[o.gender === "f" ? "f" : "m"], withMeshopt) as GLTF;
  const style = useAvatarStyle();
  const rootRef = useRef<THREE.Group>(null);

  const { scene, scale, rig, eyes } = useMemo(() => {
    const scene = cloneSkinned(kit.scene) as THREE.Group;
    const want = new Set([`${o.head}_head`, `${o.top}_top`, `${o.legs}_legs`, `${o.feet}_feet`]);
    // a node per part (a part with several materials is a group of meshes under it)
    const part = (obj: THREE.Object3D) => {
      for (let p: THREE.Object3D | null = obj; p; p = p.parent) if (/_(head|top|legs|feet)(_\d+)?$/.test(p.name)) return p.name.replace(/_\d+$/, "");
      return null;
    };
    const drop: THREE.Object3D[] = [];
    scene.traverse((x) => {
      const m = x as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      const pn = part(m);
      if (!pn || !want.has(pn)) drop.push(m);
    });
    drop.forEach((m) => m.removeFromParent());
    // the top's main colour (its biggest non-skin material) becomes the player's colour
    const tint = new THREE.Color(color);
    const used: THREE.SkinnedMesh[] = [];
    scene.traverse((x) => (x as THREE.SkinnedMesh).isSkinnedMesh && used.push(x as THREE.SkinnedMesh));
    let main: THREE.Material | null = null;
    let most = 0;
    for (const m of used) {
      if (!part(m)?.endsWith("_top")) continue;
      const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
      const groups = m.geometry.groups.length ? m.geometry.groups : [{ start: 0, count: m.geometry.index?.count ?? m.geometry.attributes.position.count, materialIndex: 0 }];
      for (const g of groups) {
        const mat = mats[g.materialIndex ?? 0];
        if (mat && !isSkin(mat.name) && g.count > most) (most = g.count), (main = mat);
      }
    }
    scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(scene, true);
    const bodyH = Math.max(0.5, box.max.y - box.min.y);
    const inks: [THREE.Object3D, THREE.Object3D][] = [];
    for (const m of used) {
      m.castShadow = true;
      m.frustumCulled = false; // skinned bounds don't follow the animation
      const conv = (mat: THREE.Material) => styled(mat as THREE.MeshStandardMaterial, style, mat === main ? tint : undefined);
      m.material = Array.isArray(m.material) ? m.material.map(conv) : conv(m.material);
      if (style !== "real") {
        const w = bodyH * (style === "cute" ? 0.0035 : style === "retro" ? 0.0085 : 0.006);
        inks.push([m.parent!, inkOutline(m, w / (m.parent?.getWorldScale(V1).y || 1), style === "cute" ? "#5a3d2b" : style === "retro" ? "#2b1a10" : "#151515")]);
      }
    }
    for (const [parent, ink] of inks) parent.add(ink);

    const bone = (n: string) => scene.getObjectByName(n) as THREE.Bone | undefined;
    const limb = (up: string, low: string, end: string): Limb => {
      const u = bone(up);
      const side = u ? Math.sign(u.getWorldPosition(V1).x - scene.getWorldPosition(V2).x) || 1 : 1;
      return { up: u, low: bone(low), end: bone(end), side };
    };
    const rig: Rig = {
      head: bone("Head"),
      arm: { R: limb("UpperArmR", "LowerArmR", "WristR"), L: limb("UpperArmL", "LowerArmL", "WristL") },
      leg: { R: limb("UpperLegR", "LowerLegR", "FootR"), L: limb("UpperLegL", "LowerLegL", "FootL") },
      wristR: bone("WristR"),
      fingerR: bone("Middle1R"),
    };

    // Face: eye and mouth decals on the head bone, where the model's own eyes are (found from the
    // head mesh's "Eye" material), facing forward.
    const eyes: THREE.Mesh[] = [];
    const head = rig.head;
    if (head) {
      const eyePts: THREE.Vector3[] = [];
      for (const m of used) {
        if (!part(m)?.endsWith("_head")) continue;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        const pos = m.geometry.attributes.position;
        const groups = m.geometry.groups.length ? m.geometry.groups : [{ start: 0, count: m.geometry.index?.count ?? pos.count, materialIndex: 0 }];
        for (const g of groups) {
          // the men's heads call it "Eye"; the women's draw eyes and brows in "Brown"
          if (!/^(eye|brown)$/i.test(mats[g.materialIndex ?? 0]?.name ?? "")) continue;
          for (let i = g.start; i < g.start + g.count; i++) {
            const vi = m.geometry.index ? m.geometry.index.getX(i) : i;
            eyePts.push(m.getVertexPosition(vi, new THREE.Vector3()).applyMatrix4(m.matrixWorld));
          }
        }
      }
      head.updateWorldMatrix(true, false);
      const inv = new THREE.Matrix4().copy(head.matrixWorld).invert();
      const fwd = new THREE.Vector3(0, 0, 1).transformDirection(inv).normalize(); // the body faces +z
      const up = new THREE.Vector3(0, 1, 0).transformDirection(inv).normalize();
      const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
      const sideOf = (p: THREE.Vector3) => p.dot(right);
      const local = eyePts.map((p) => p.clone().applyMatrix4(inv));
      const headScale = head.getWorldScale(new THREE.Vector3()).x;
      const metre = 1 / headScale; // head-bone units per metre
      const centre = (pts: THREE.Vector3[]) => pts.reduce((a, b) => a.add(b), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, pts.length));
      // per side, the lower part of what was found (leaves the eyebrows out)
      const lower = (pts: THREE.Vector3[]) => {
        const ys = pts.map((p) => p.dot(up)).sort((a, b) => a - b);
        const cut = ys[Math.floor(ys.length * 0.6)] ?? 0;
        return pts.filter((p) => p.dot(up) <= cut);
      };
      const lp = lower(local.filter((p) => sideOf(p) > 0));
      const rp = lower(local.filter((p) => sideOf(p) <= 0));
      const basis = new THREE.Matrix4().makeBasis(right, up, fwd);
      const q = new THREE.Quaternion().setFromRotationMatrix(basis);
      const size = (style === "cute" ? 0.034 : style === "retro" ? 0.032 : style === "toon" ? 0.028 : 0.022) * metre;
      const iris = IRIS[hash(seed) % IRIS.length];
      const eyeMat = new THREE.MeshBasicMaterial({ map: eyeTexture(style, iris), transparent: true, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false });
      if (lp.length && rp.length) {
        for (const pts of [lp, rp]) {
          const e = new THREE.Mesh(new THREE.PlaneGeometry(size, size * (style === "real" ? 0.8 : 1.05)), eyeMat);
          e.position.copy(centre(pts)).addScaledVector(fwd, 0.006 * metre);
          if (style === "cute") e.position.addScaledVector(up, -0.006 * metre);
          e.quaternion.copy(q);
          e.name = "eye";
          head.add(e);
          eyes.push(e);
        }
        const mid = centre([...lp, ...rp]);
        const mouth = new THREE.Mesh(
          new THREE.PlaneGeometry(0.06 * metre * (style === "retro" ? 1.2 : style === "cute" ? 0.85 : 1), 0.03 * metre),
          new THREE.MeshBasicMaterial({ map: mouthTexture(style), transparent: true, polygonOffset: true, polygonOffsetFactor: -4, toneMapped: false }),
        );
        mouth.position.copy(mid).addScaledVector(up, -0.068 * metre).addScaledVector(fwd, 0.016 * metre);
        mouth.quaternion.copy(q);
        mouth.name = "mouth";
        head.add(mouth);
      }
    }
    const scale = (HEIGHT / bodyH) * (style === "cute" ? 0.8 : style === "retro" ? 0.96 : 1);
    if (import.meta.env.VITE_MV_DEBUG === "1") ((window as unknown as { __mvHumans?: object[] }).__mvHumans ??= []).push({ seed, outfit: o, scene, head: rig.head }); // tests: inspect avatars
    return { scene, scale, rig, eyes };
  }, [kit, color, seed, style, o]);

  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const actions = useMemo(() => {
    const get = (name: string) => {
      const a = mixer.clipAction(kit.animations.find((c) => c.name === name)!);
      a.play();
      return a;
    };
    return { idle: get("Idle"), walk: get("Walk"), run: get("Run") };
  }, [kit, mixer]);
  useEffect(() => () => void mixer.stopAllAction(), [mixer]);
  const body = useRef<THREE.Group>(null);
  const blink = useRef({ next: 2 + (hash(seed) % 30) / 10, until: 0 });

  const last = useRef<THREE.Vector3 | null>(null);
  const speed = useRef(0);
  const world = useMemo(() => new THREE.Vector3(), []);
  useFrame((st, dt) => {
    const r = rootRef.current;
    if (!r || dt <= 0) return;
    r.getWorldPosition(world);
    const prev = last.current;
    let v = 0;
    if (prev) {
      const d = Math.hypot(world.x - prev.x, world.z - prev.z);
      v = d > 8 ? 0 : d / dt; // a door or stairs jump is not running
    }
    last.current = (prev ?? new THREE.Vector3()).copy(world);
    const seated = !!riding?.();
    if (seated) v = 0;
    speed.current += (v - speed.current) * Math.min(1, dt * 8);
    const s = speed.current;
    // idle → walk → run blend by speed
    const walkW = THREE.MathUtils.clamp((s - 0.2) / 1.2, 0, 1) * (1 - THREE.MathUtils.clamp((s - 2.5) / 1.5, 0, 1));
    const runW = THREE.MathUtils.clamp((s - 2.5) / 1.5, 0, 1);
    actions.idle.setEffectiveWeight(1 - Math.max(walkW, runW));
    actions.walk.setEffectiveWeight(walkW);
    actions.run.setEffectiveWeight(runW);
    actions.walk.setEffectiveTimeScale(THREE.MathUtils.clamp(s / WALK_SPEED, 0.6, 1.6));
    actions.run.setEffectiveTimeScale(THREE.MathUtils.clamp(s / RUN_SPEED, 0.7, 1.6));
    mixer.update(Math.min(dt, 0.1));
    // cute style: a big round head on the smaller body (hair and face grow with it)
    rig.head?.scale.setScalar(style === "cute" ? 1.6 : style === "retro" ? 1.15 : 1);
    // blink every few seconds
    const t = st.clock.elapsedTime;
    const b = blink.current;
    if (t > b.next) (b.until = t + 0.12), (b.next = t + 2.5 + Math.random() * 3);
    const closed = t < b.until;
    for (const e of eyes) e.scale.y = closed ? 0.12 : 1;

    scene.getWorldQuaternion(BODYQ);
    const dbg = import.meta.env.VITE_MV_DEBUG === "1" ? (window as unknown as { __mvArm?: typeof ARM; __mvArmForce?: ArmPose }) : undefined;
    const A = dbg?.__mvArm ?? ARM;
    // Seated: thighs forward, shins down, the body lowered so the hips rest on the seat.
    if (seated) for (const l of [rig.leg.L, rig.leg.R]) pose(l, A.sit, 1);
    if (body.current) body.current.position.y = seated ? -SIT_DROP : 0;
    // Right arm: the cup pose if there is one, else (seated) the forearm rests on the thigh.
    const p = (hand && dbg?.__mvArmForce) || arm?.();
    if (p) {
      for (const [k, w] of [["hold", p.hold ?? 0], ["table", p.table ?? 0], ["mouth", p.mouth ?? 0]] as const) if (w > 0) pose(rig.arm.R, A[k], w);
    } else if (seated) pose(rig.arm.R, A.lap, 1);
    // Left arm: seated, on the table when the right hand is at one, else on the thigh.
    if (seated) pose(rig.arm.L, (p?.table ?? 0) > 0 ? A.table : A.lap, 1);
    if (hand && rig.wristR) {
      rig.wristR.updateWorldMatrix(true, false);
      const w = V1.setFromMatrixPosition(rig.wristR.matrixWorld);
      const out = hands.get(hand) ?? new THREE.Vector3();
      if (rig.fingerR) {
        rig.fingerR.updateWorldMatrix(true, false);
        V2.setFromMatrixPosition(rig.fingerR.matrixWorld);
        out.copy(w).lerp(V2, A.grip); // the palm, between the wrist and the knuckles
      } else out.copy(w);
      hands.set(hand, out);
    }
  });
  useEffect(() => () => void (hand && hands.delete(hand)), [hand]);

  return (
    <group ref={rootRef}>
      <group ref={body}>
        <primitive object={scene} scale={scale} />
      </group>
    </group>
  );
}
