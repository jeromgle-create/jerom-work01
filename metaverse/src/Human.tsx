// Realistic animated people for every avatar: a rigged human mannequin with idle / walk / run clips,
// tinted with the player's colour. Model: public/models/xbot.glb (Mixamo "X Bot" from the three.js
// examples, trimmed to three clips and meshopt-compressed). Another Mixamo body can't simply borrow
// these clips: its rest pose differs, so it needs its own clips (or proper retargeting).
import { Suspense, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { ARM, hands, type ArmPose } from "./hands";
import { inkOutline, inkShell, rampFor, useAvatarStyle, type AvatarStyle } from "./toon";

const E = new THREE.Euler();
const QA = new THREE.Quaternion();
const QB = new THREE.Quaternion();
type Bend = { arm: number[]; fore: number[]; hand: number[] };
/** Add the blended pose rotations to one bone (after the clips set it this frame); later poses win. */
function bend(bone: THREE.Object3D | undefined, part: keyof Bend, poses: [Bend, number][]) {
  if (!bone) return;
  QB.identity();
  let any = false;
  for (const [pose, w] of poses) {
    if (w <= 0) continue;
    const r = pose[part];
    QA.setFromEuler(E.set(r[0], r[1], r[2]));
    QB.slerp(QA, w);
    any = true;
  }
  if (any) bone.quaternion.multiply(QB);
}

const URL = "/models/xbot.glb";
const HEIGHT = 1.75; // metres, same as the old capsule avatar
const WALK_SPEED = 1.6; // m/s the walk clip looks right at
const RUN_SPEED = 4.2; // m/s the run clip looks right at
const SIT_HIP = -Math.PI / 2; // thigh swing for sitting (local x of the Mixamo leg bones)
const SIT_KNEE = Math.PI / 2;
const SIT_DROP = 0.5; // metres the seated body is lowered

const withMeshopt = (l: GLTFLoader) => {
  l.setMeshoptDecoder(MeshoptDecoder);
};

type Props = {
  color: string;
  /** stable per player (their id): picks hair, trousers and skin tone */
  seed?: string;
  /** true while seated on a ride: play idle whatever the speed */
  riding?: () => boolean;
  /** right-arm pose (carrying / drinking), blended on top of the clips */
  arm?: () => ArmPose | null;
  /** publish the right hand's world position under this key (see hands.ts) */
  hand?: string;
  /** clothes picked on the join screen (shared/outfits.js) */
  outfit?: { top: string; hat: string } | null;
  fallback: ReactNode;
};

export default function Human(props: Props) {
  return (
    <Suspense fallback={props.fallback}>
      <HumanModel {...props} />
    </Suspense>
  );
}

const HAIR = ["#1d1a18", "#2b211b", "#3a2a1e", "#191919", "#4a3426"];
const PANTS = ["#26324a", "#2f2f35", "#3b4a5e", "#5a4632", "#1f2a3a"];
const SKIN = ["#f1c7a5", "#e8b893", "#f6d2b5", "#dcaa84"];
const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7) >>> 0;

/** Clothes types (see shared/outfits.js) as numbers for the shader. */
const TOP_ID: Record<string, number> = { tee: 0, hoodie: 1, uniform: 2, dress: 3, overalls: 4, raincoat: 5 };
type Look = { skin: string; shirt: string; pants: string; shoes: string; hair: string; top: number };

/**
 * Clothes painted on the mannequin by body region, from the bind-pose vertex position (the mesh's
 * own normalised coordinates: y = height, x = arm span in the T-pose): head and hands skin, upper
 * body the top (player colour), legs trousers, feet shoes; the top's type changes sleeves, legs,
 * straps, collar and length (dress / raincoat reach the knees).
 */
function outfitMaterial(src: THREE.MeshStandardMaterial, geo: THREE.BufferGeometry, c: Look, joints: boolean, style: AvatarStyle) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  // webtoon: flat cel bands; cute: four soft bands and pastel colours (same clothes painting)
  const mat =
    style === "real"
      ? new THREE.MeshStandardMaterial({ roughness: joints ? 0.5 : 0.75, metalness: 0 })
      : new THREE.MeshToonMaterial({ gradientMap: rampFor(style) });
  mat.name = src.name;
  const u = {
    bbMin: { value: bb.min.clone() },
    bbMax: { value: bb.max.clone() },
    cSkin: { value: new THREE.Color(c.skin) },
    cShirt: { value: new THREE.Color(c.shirt) },
    cPants: { value: new THREE.Color(c.pants) },
    cShoes: { value: new THREE.Color(c.shoes) },
    top: { value: c.top },
    // pastel: mix towards white (cute) or a faded warm cel colour (retro)
    pastel: { value: style === "cute" ? 0.1 : style === "retro" ? 0.14 : 0 },
    tint: { value: new THREE.Color(style === "retro" ? "#f3d9b0" : "#ffffff") },
    // joint rings a little darker, like seams; cel shading gets no environment light: lift it
    shade: { value: style === "cute" ? (joints ? 1.12 : 1.22) : style === "retro" ? (joints ? 1.18 : 1.26) : style === "toon" ? (joints ? 1.3 : 1.45) : joints ? 0.86 : 1 },
  };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vBind;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvBind = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        "#include <common>\nvarying vec3 vBind;\nuniform vec3 bbMin, bbMax, cSkin, cShirt, cPants, cShoes, tint;\nuniform float shade, pastel;\nuniform int top;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float hn = (vBind.y - bbMin.y) / (bbMax.y - bbMin.y);
        float xn = abs(vBind.x - (bbMin.x + bbMax.x) * 0.5) / ((bbMax.x - bbMin.x) * 0.5);
        vec3 navy = vec3(0.13, 0.17, 0.32), denim = vec3(0.24, 0.38, 0.62), rain = vec3(0.98, 0.80, 0.18);
        vec3 wear;
        if (hn > 0.835 || xn > 0.8) wear = cSkin;                 // head, hands
        else if (hn > 0.535) {                                     // body and arms
          wear = top == 5 ? rain : top == 2 ? navy : cShirt;
          bool arms = xn > 0.42;
          // short sleeves (tee, dress, overalls); hoodie, uniform, raincoat have long ones
          if ((top == 0 || top == 3 || top == 4) && arms && hn > 0.6) wear = cSkin;
          if (top == 2 && !arms && xn < 0.12 && hn > 0.73) wear = vec3(0.96);            // white collar
          if (top == 2 && !arms && xn < 0.03 && hn > 0.6 && hn < 0.8) wear = cShirt;     // tie in your colour
          if (top == 4 && !arms && (hn < 0.64 || (abs(xn - 0.17) < 0.045 && hn < 0.8))) wear = denim; // bib and straps
          if (top == 1 && !arms && xn < 0.2 && hn > 0.57 && hn < 0.63) wear *= 0.8;   // hoodie pocket
        } else if (hn > 0.045) {                                   // legs
          wear = top == 4 ? denim : top == 2 ? vec3(0.42, 0.43, 0.47) : cPants;
          if (top == 3) wear = hn > 0.33 ? cShirt : cSkin;         // dress to the knees, bare legs
          if (top == 5 && hn > 0.3) wear = rain;                   // long raincoat
        } else wear = top == 5 ? vec3(0.95, 0.75, 0.15) : cShoes;  // rain boots
        wear = mix(wear, tint, pastel);
        diffuseColor.rgb = wear * shade;`,
      );
  };
  mat.customProgramCacheKey = () => `outfit-${joints}-${style}`;
  return mat;
}

/** A material for added pieces (hats, skirts, hoods) in the current style. */
function partMaterial(color: string, style: AvatarStyle) {
  const c = new THREE.Color(color);
  if (style === "cute") c.lerp(new THREE.Color("#ffffff"), 0.1);
  if (style === "retro") c.lerp(new THREE.Color("#f3d9b0"), 0.14);
  return style === "real"
    ? new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
    : new THREE.MeshToonMaterial({ color: c.multiplyScalar(style === "cute" ? 1.05 : style === "retro" ? 1.15 : 1.25), gradientMap: rampFor(style) });
}

/** Hat on the head bone (bone units are centimetres; the head is about 13 cm in radius). */
function makeHat(kind: string, color: string, style: AvatarStyle) {
  const g = new THREE.Group();
  const m = (c: string) => partMaterial(c, style);
  if (kind === "straw") {
    const straw = m("#e8c77a");
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 1.2, 28), straw);
    brim.position.y = 20;
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(11, 12.5, 9, 22), straw);
    crown.position.y = 25;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(12.6, 12.6, 2.4, 22), m("#d64545"));
    band.position.y = 22;
    g.add(brim, crown, band);
  } else if (kind === "beret") {
    const b = new THREE.Mesh(new THREE.SphereGeometry(15, 22, 12), m(color));
    b.scale.set(1, 0.42, 1);
    b.position.set(2, 22, -1);
    b.rotation.z = -0.25;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 2.5, 6), m("#333333"));
    stalk.position.set(2.5, 28, -1);
    g.add(b, stalk);
  } else if (kind === "cap") {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(13.6, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), m(color));
    dome.position.y = 15;
    const peak = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1, 20, 1, false, -Math.PI / 2, Math.PI), m(color));
    peak.position.set(0, 15.4, 8);
    peak.scale.set(1, 1, 1.5);
    g.add(dome, peak);
  } else if (kind === "beanie") {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(13.8, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), m(color));
    dome.position.y = 14;
    dome.scale.set(1, 1.15, 1);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(14, 14, 4, 22), m("#f2efe6"));
    cuff.position.y = 15;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(3.6, 12, 8), m("#f2efe6"));
    pom.position.y = 30.5;
    g.add(dome, cuff, pom);
  }
  return g;
}

function HumanModel({ color, riding, arm, hand, seed = "", outfit }: Props) {
  const model = useLoader(GLTFLoader, URL, withMeshopt) as GLTF;
  const style = useAvatarStyle();
  const root = useRef<THREE.Group>(null);
  const top = outfit?.top ?? "tee";
  const hat = outfit?.hat ?? "none";

  const { scene, scale } = useMemo(() => {
    const scene = cloneSkinned(model.scene) as THREE.Group;
    model.scene.updateMatrixWorld(true); // the rig's own scale (e.g. 0.01) must be in the bounds
    const box = new THREE.Box3().setFromObject(model.scene, true);
    // cute: a smaller, chibi body (the head is made bigger below)
    const scale = (HEIGHT / Math.max(0.01, box.max.y - box.min.y)) * (style === "cute" ? 0.8 : style === "retro" ? 0.96 : 1);
    const h = hash(seed);
    const look: Look = { skin: SKIN[h % SKIN.length], shirt: color, pants: PANTS[(h >>> 3) % PANTS.length], shoes: "#f2f2f0", hair: HAIR[(h >>> 6) % HAIR.length], top: TOP_ID[top] ?? 0 };
    const inks: [THREE.Object3D, THREE.Object3D][] = [];
    scene.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.frustumCulled = false; // skinned bounds don't follow the animation
      const src = m.material as THREE.MeshStandardMaterial;
      m.material = outfitMaterial(src, m.geometry, look, /Joints/i.test(src.name), style);
      if (style !== "real" && m.isSkinnedMesh) {
        // ink width as a share of the body height in the mesh's own units (the rig's units vary);
        // cute style: a thinner, warm brown line instead of black ink
        m.geometry.computeBoundingBox();
        const gb = m.geometry.boundingBox!;
        // retro: bold dark-brown lines, like hand-inked cels
        const hgt = gb.max.y - gb.min.y;
        inks.push([m.parent!, style === "cute" ? inkOutline(m, hgt * 0.0035, "#5a3d2b") : style === "retro" ? inkOutline(m, hgt * 0.0085, "#2b1a10") : inkOutline(m, hgt * 0.006)]);
      }
    });
    for (const [parent, ink] of inks) parent.add(ink);
    // Skirt-like pieces on the hips (dress, raincoat) and a hood (hoodie, raincoat), in bone units (cm).
    const hips = scene.getObjectByName("mixamorigHips");
    if (hips && (top === "dress" || top === "raincoat")) {
      const len = top === "dress" ? 34 : 44;
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(15, top === "dress" ? 25 : 21, len, 20, 1, true), partMaterial(top === "dress" ? "#" + new THREE.Color(color).multiplyScalar(0.82).getHexString() : "#f2c21b", style));
      (skirt.material as THREE.Material).side = THREE.DoubleSide;
      skirt.position.y = -len / 2 + 6;
      skirt.castShadow = true;
      hips.add(skirt);
    }
    const neck = scene.getObjectByName("mixamorigNeck");
    if (neck && (top === "hoodie" || top === "raincoat")) {
      const hood = new THREE.Mesh(new THREE.SphereGeometry(11, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), partMaterial(top === "raincoat" ? "#f8cd2e" : color, style));
      hood.position.set(0, 4, -8);
      hood.rotation.x = -1.9;
      hood.scale.set(1.1, 1, 0.7);
      neck.add(hood);
    }
    // Hair and a face on the head bone (bone units are centimetres: the rig is scaled by 0.01).
    const head = scene.getObjectByName("mixamorigHead");
    if (head) {
      const hairMat = partMaterial(look.hair, style);
      const hair = new THREE.Mesh(new THREE.SphereGeometry(12.6, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
      hair.position.set(0, 12.8, -1.4);
      hair.scale.set(1, 0.95, 1.08);
      hair.castShadow = true;
      const fringe = new THREE.Mesh(new THREE.SphereGeometry(12.4, 20, 8, Math.PI * 0.15, Math.PI * 0.7, Math.PI * 0.32, Math.PI * 0.14), hairMat);
      fringe.position.set(0, 12.8, 0.2);
      fringe.rotation.y = Math.PI; // fringe over the forehead (front = +z)
      const eyeMat = new THREE.MeshStandardMaterial({ color: "#1b1b1b", roughness: 0.3 });
      const eyes = [-3.3, 3.3].map((x) => {
        const e: THREE.Mesh = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), eyeMat as THREE.Material);
        e.position.set(x * 1.25, 11.2, 13.6);
        e.scale.set(1, 1.25, 0.6);
        return e;
      });
      if (style !== "real") {
        // big eyes with a white sparkle; cute: warm brown eyes, rounder hair and rosy cheeks
        const white = new THREE.MeshBasicMaterial({ color: "#ffffff" });
        if (style === "retro") {
          // big round white eyes with black pupils, thick brows, chunky spiky hair
          const pupil = new THREE.MeshBasicMaterial({ color: "#111111" });
          for (const e of eyes) {
            e.scale.set(1.75, 2.05, 0.55);
            e.position.y = 11;
            e.material = white;
            // on the front of the white (sphere radius 1.5), big enough to read from the game camera
            const p = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 8), pupil);
            p.position.set(0, -0.15, 1.42);
            p.scale.set(1, 1, 0.4);
            const g = new THREE.Mesh(new THREE.SphereGeometry(0.24, 6, 4), white);
            g.position.set(0.3, 0.35, 0.7);
            p.add(g);
            e.add(p);
          }
          const brow = new THREE.MeshBasicMaterial({ color: "#2b1a10" });
          for (const x of [-1, 1]) {
            const b = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.5, 1.2), brow);
            b.position.set(x * 4.2, 14.9, 13.3);
            b.rotation.z = x * -0.12;
            head.add(b);
          }
          // spikes around the crown and over the forehead
          const spikes: [number, number, number, number, number][] = [
            [0, 25.5, -1, 0, 0], [-6, 24, 0, 0.5, 0.15], [6, 24, 0, -0.5, 0.15], [-10, 20, 1, 0.95, 0.1], [10, 20, 1, -0.95, 0.1],
            [-4, 22, 9, 0.35, 0.9], [4, 22, 9, -0.35, 0.9], [0, 23, -8, 0, -0.8],
          ];
          // under a hat only the fringe spikes show (the crown ones would poke through)
          for (const [x, y, z, rz, rx] of hat === "none" ? spikes : spikes.filter((q) => q[2] > 5)) {
            const sp = new THREE.Mesh(new THREE.ConeGeometry(4.2, 9, 6), hairMat);
            sp.position.set(x, y, z);
            sp.rotation.set(rx, 0, rz);
            sp.castShadow = true;
            head.add(sp);
            head.add(inkShell(sp, 1.1, "#2b1a10"));
          }
          hair.scale.set(1.06, 1.02, 1.1);
          head.add(inkShell(hair, 1.06, "#2b1a10"));
        }
        for (const e of style === "retro" ? [] : eyes) {
          e.scale.set(style === "cute" ? 1.6 : 1.45, style === "cute" ? 2.1 : 1.9, 0.6);
          e.position.y = style === "cute" ? 10.4 : 11.2;
          e.material = new THREE.MeshBasicMaterial({ color: style === "cute" ? "#3b2417" : "#141414" });
          const glint = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), white);
          glint.position.set(0.45, 0.55, 0.9);
          e.add(glint);
        }
        if (style === "cute") {
          hair.scale.set(1.1, 1.05, 1.15);
          fringe.scale.set(1.08, 1.1, 1.1);
          const blush = new THREE.MeshBasicMaterial({ color: "#ff9b9b", transparent: true, opacity: 0.55, depthWrite: false });
          for (const x of [-7, 7]) {
            const b = new THREE.Mesh(new THREE.CircleGeometry(2.1, 16), blush);
            b.position.set(x, 6.8, 12.2);
            b.rotation.y = x * 0.045;
            head.add(b);
          }
          head.add(inkShell(hair, 1.04, "#5a3d2b"));
        } else if (style === "toon") head.add(inkShell(hair, 1.06));
      }
      head.add(hair, fringe, ...eyes);
      if (hat !== "none") head.add(makeHat(hat, color, style));
    }
    if (import.meta.env.VITE_MV_DEBUG === "1") ((window as unknown as { __mvHumans?: object[] }).__mvHumans ??= []).push({ seed, top, scene }); // tests: inspect avatars
    return { scene, scale };
  }, [model, color, seed, style, top, hat]);

  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const actions = useMemo(() => {
    const get = (name: string) => {
      const a = mixer.clipAction(model.animations.find((c) => c.name === name)!);
      a.play();
      return a;
    };
    return { idle: get("idle"), walk: get("walk"), run: get("run") };
  }, [model, mixer]);
  useEffect(() => () => void mixer.stopAllAction(), [mixer]);
  // Bones bent by hand for the sitting pose (the clips have none).
  const legs = useMemo(() => {
    const b = (n: string) => scene.getObjectByName(n) as THREE.Bone | undefined;
    return {
      up: [b("mixamorigLeftUpLeg"), b("mixamorigRightUpLeg")],
      knee: [b("mixamorigLeftLeg"), b("mixamorigRightLeg")],
      arm: b("mixamorigRightArm"),
      fore: b("mixamorigRightForeArm"),
      hand: b("mixamorigRightHand"),
      head: b("mixamorigHead"),
      left: { arm: b("mixamorigLeftArm"), fore: b("mixamorigLeftForeArm"), hand: b("mixamorigLeftHand") },
    };
  }, [scene]);
  const body = useRef<THREE.Group>(null);

  const last = useRef<THREE.Vector3 | null>(null);
  const speed = useRef(0);
  const world = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const r = root.current;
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
    // cute style: a big round head on the smaller body (hair, face and hat grow with it)
    legs.head?.scale.setScalar(style === "cute" ? 1.6 : style === "retro" ? 1.15 : 1);
    // Seated on a ride: thighs forward, shins down, and the body lowered so the feet hang where the
    // standing feet were (ride poses give the feet height) and the hips rest on the seat.
    for (const bone of legs.up) bone?.rotateX(seated ? SIT_HIP : 0);
    for (const bone of legs.knee) bone?.rotateX(seated ? SIT_KNEE : 0);
    if (body.current) body.current.position.y = seated ? -SIT_DROP : 0;
    // Carrying a cup / drinking: bend the right arm, then tell the cup where the hand is.
    // test builds can try other angles / force a pose from the console (tuning)
    const dbg = import.meta.env.VITE_MV_DEBUG === "1" ? (window as unknown as { __mvArm?: typeof ARM; __mvArmForce?: ArmPose }) : undefined;
    const A = dbg?.__mvArm ?? ARM;
    const p = (hand && dbg?.__mvArmForce) || arm?.();
    // Right arm: the cup pose if there is one, else (seated) the forearm rests on the thigh.
    const right: [Bend, number][] = p
      ? [[A.hold, p.hold ?? 0], [A.table, p.table ?? 0], [A.mouth, p.mouth ?? 0]]
      : seated
        ? [[A.lap, 1]]
        : [];
    // Left arm: seated, on the table when the right hand is at one, else on the thigh.
    const left: [Bend, number][] = seated ? [[(p?.table ?? 0) > 0 ? A.left.table : A.left.lap, 1]] : [];
    for (const k of ["arm", "fore", "hand"] as const) {
      bend(legs[k], k, right);
      bend(legs.left[k], k, left);
    }
    if (hand && legs.hand) {
      legs.hand.updateWorldMatrix(true, false);
      const v = hands.get(hand) ?? new THREE.Vector3();
      hands.set(hand, legs.hand.localToWorld(v.set(A.grip[0], A.grip[1], A.grip[2])));
    }
  });
  useEffect(() => () => void (hand && hands.delete(hand)), [hand]);

  return (
    <group ref={root}>
      <group ref={body}>
        <primitive object={scene} scale={scale} />
      </group>
    </group>
  );
}
