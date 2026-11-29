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
  outfit?: { top: string; hat: string; hair?: string } | null;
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
const TOP_ID: Record<string, number> = { tee: 0, hoodie: 1, uniform: 2, dress: 3, overalls: 4, raincoat: 5, suit: 6, gown: 7, hanbok: 8 };
type Look = { skin: string; shirt: string; pants: string; shoes: string; hair: string; top: number; skirt: string };
/** Hanbok skirt (chima) colours: one that sets off the jacket (picked per player). */
const CHIMA = ["#b8233a", "#23336e", "#6b2f86", "#1f6b5a", "#c25a1c"];
const SUIT = "#2a2d36";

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
    cSkirt: { value: new THREE.Color(c.skirt) },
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
        "#include <common>\nvarying vec3 vBind;\nuniform vec3 bbMin, bbMax, cSkin, cShirt, cPants, cShoes, cSkirt, tint;\nuniform float shade, pastel;\nuniform int top;",
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        float hn = (vBind.y - bbMin.y) / (bbMax.y - bbMin.y);
        float xn = abs(vBind.x - (bbMin.x + bbMax.x) * 0.5) / ((bbMax.x - bbMin.x) * 0.5);
        vec3 navy = vec3(0.13, 0.17, 0.32), denim = vec3(0.24, 0.38, 0.62), rain = vec3(0.98, 0.80, 0.18), suit = vec3(0.165, 0.176, 0.212);
        vec3 wear;
        if (hn > 0.835 || xn > 0.8) wear = cSkin;                 // head, hands
        else if (hn > 0.535) {                                     // body and arms
          wear = top == 5 ? rain : top == 2 ? navy : top == 6 ? suit : cShirt;
          bool arms = xn > 0.42;
          // short sleeves (tee, dress, overalls); hoodie, uniform, raincoat have long ones
          if ((top == 0 || top == 3 || top == 4) && arms && hn > 0.6) wear = cSkin;
          if (top == 2 && !arms && xn < 0.1 && hn > 0.76) wear = vec3(0.96);            // white collar
          if (top == 2 && !arms && xn < 0.03 && hn > 0.6 && hn < 0.8) wear = cShirt;     // tie in your colour
          if (top == 4 && !arms && (hn < 0.64 || (abs(xn - 0.17) < 0.045 && hn < 0.8))) wear = denim; // bib and straps
          if (top == 1 && !arms && xn < 0.2 && hn > 0.57 && hn < 0.63) wear *= 0.8;   // hoodie pocket
          if (top == 6 && !arms && xn < 0.075 - (0.8 - hn) * 0.35 && hn > 0.68) wear = vec3(0.96);   // shirt in the jacket's V
          if (top == 6 && !arms && xn < 0.03 && hn > 0.62 && hn < 0.79) wear = cShirt;   // tie in your colour
          if (top == 8 && !arms && hn < 0.71) wear = cSkirt;                             // chima tied high
          if (top == 8 && !arms && xn < 0.16 && hn > 0.765 && hn < 0.8) wear = vec3(0.97); // white collar band
        } else if (hn > 0.045) {                                   // legs
          wear = top == 4 ? denim : top == 2 ? vec3(0.42, 0.43, 0.47) : top == 6 ? suit : cPants;
          if (top == 7 || top == 8) wear = cSkirt;                 // long skirts
          if (top == 3) wear = hn > 0.33 ? cShirt : cSkin;         // dress to the knees, bare legs
          if (top == 5 && hn > 0.3) wear = rain;                   // long raincoat
        } else wear = top == 5 ? vec3(0.95, 0.75, 0.15) : top == 6 ? vec3(0.07) : cShoes;  // rain boots, polished shoes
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

/**
 * Hairstyles on the head bone (cm; the head is a ~13 cm ball centred near (0, 11, -1), the face is +z):
 * curtains for bob / long hair (open at the face), tails, a bun, curls.
 */
function hairPieces(kind: string, mat: THREE.Material, hat: boolean) {
  const out: THREE.Mesh[] = [];
  const curtain = (h: number, y: number, r1: number) => {
    // a cylinder's angle 0 is +z (the face): leave a 100° opening there
    const m = new THREE.Mesh(new THREE.CylinderGeometry(13.4, r1, h, 22, 1, true, 0.9, Math.PI * 2 - 1.8), mat);
    m.position.set(0, y, -1.6);
    m.scale.z = 1.06;
    (m.material as THREE.Material).side = THREE.DoubleSide;
    return m;
  };
  const blob = (r: number, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rx, 0, rz);
    return m;
  };
  if (kind === "bob") out.push(curtain(14, 8.5, 14.6));
  if (kind === "long") out.push(curtain(32, 0.5, 16.5));
  if (kind === "ponytail") out.push(blob(2.8, 0, 15, -13.8), blob(5.6, 0, 4, -18, 0.7, 1.9, 0.7, -0.35));
  if (kind === "twin")
    for (const s of [-1, 1]) out.push(blob(2.6, s * 12.4, 13.5, -3.5), blob(5.4, s * 16, 4, -4, 0.62, 1.8, 0.62, 0, s * 0.3));
  if (kind === "bun") out.push(hat ? blob(5.6, 0, 9, -14.5) : blob(6.6, 0, 24, -7.5)); // under a hat: a low bun
  if (kind === "curly")
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, up = i % 2 ? 0.55 : 0.95; // two rings of curls round the crown
      const r = 12.4 * Math.cos(up * 0.9);
      if (Math.cos(a) > 0.75 && up < 0.7) continue; // keep the face clear
      out.push(blob(4.4, Math.sin(a) * r, 12.8 + 12.4 * Math.sin(up * 0.9) - 1, -1.4 + Math.cos(a) * r));
    }
  if (kind === "curly" && !hat) out.push(blob(5.5, 0, 24.5, -2));
  return out;
}

/** A torso cross-section: world height (cm), half width, half depth, centre z. */
type Ring = [number, number, number, number];
/** Bind-pose world position (y, z, cm) of the bones the shells hang on. */
const BONE_AT: Record<string, [number, number]> = { Hips: [104, 2.1], Spine1: [124.3, 1.2] };
// measured on the X Bot (half width / depth of the body at each height) plus about 1.3 cm of cloth
const HIPS_RINGS: Ring[] = [[97, 18.2, 14.6, -0.9], [104, 18.4, 14.2, -1.2], [110, 16.4, 13, 0], [117, 15.4, 12.8, 1]];
const CHEST_RINGS: Ring[] = [
  [111, 15.8, 13.2, 0.4], [120, 15, 13.6, 1.6], [128, 15.4, 14.2, 2], [134, 16.6, 14, 1], [140, 18, 13.8, -1],
  [145, 17.8, 11.8, -3], [150, 16, 9.2, -4.2], [153, 12.5, 7.6, -3.8], [155.5, 7.6, 6.2, -2.8],
];
/** z of the chest's front at a height (for flat details: tie, buttons, bib). */
function frontZ(wy: number) {
  const r = CHEST_RINGS;
  for (let i = 1; i < r.length; i++)
    if (wy <= r[i][0]) {
      const t = (wy - r[i - 1][0]) / (r[i][0] - r[i - 1][0]);
      return THREE.MathUtils.lerp(r[i - 1][2] + r[i - 1][3], r[i][2] + r[i][3], Math.max(0, t));
    }
  return r[r.length - 1][2] + r[r.length - 1][3];
}
/** An open tube through elliptical rings (bone-local: y and z relative to the bone), `grow` cm bigger. */
function ringStack(rings: Ring[], at: [number, number], grow: number, seg = 24) {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const [y, a, b, c] of rings)
    for (let i = 0; i <= seg; i++) {
      const t = (i / seg) * Math.PI * 2;
      pos.push(Math.sin(t) * (a + grow), y - at[0], c - at[1] + Math.cos(t) * (b + grow));
    }
  for (let j = 0; j < rings.length - 1; j++)
    for (let i = 0; i < seg; i++) {
      const p = j * (seg + 1) + i, q = p + seg + 1;
      idx.push(p, p + 1, q, p + 1, q + 1, q); // outward-facing (the ink copy draws only its far side)
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A cloth tube along a bone (bone units: cm; arms run along ±x, legs along -y in the bind pose). */
function tube(len: number, r0: number, r1: number, mat: THREE.Material, axis: "x+" | "x-" | "y-", from = 0) {
  // r0 at the joint end, r1 at the far end (a cylinder's top is +y: up for legs, rotated out for arms)
  const m = new THREE.Mesh(axis === "y-" ? new THREE.CylinderGeometry(r0, r1, len, 14, 1, true) : new THREE.CylinderGeometry(r1, r0, len, 14, 1, true), mat);
  m.castShadow = true;
  const mid = from + len / 2;
  if (axis === "y-") m.position.y = -mid;
  else {
    m.rotation.z = axis === "x+" ? -Math.PI / 2 : Math.PI / 2; // +y turned to +x / -x
    m.position.x = axis === "x+" ? mid : -mid;
  }
  return m;
}
const ball = (r: number, mat: THREE.Material) => new THREE.Mesh(new THREE.SphereGeometry(r, 12, 8), mat);

/**
 * Clothes as a layer over the mannequin, so its joint rings never show: sleeves and trouser legs are
 * tubes on the arm / leg bones (with a ball at the elbow and knee so bending leaves no gap), skirts are
 * flared open cones, plus a hood, a jacket hem, a hanbok ribbon. Sizes measured on the X Bot (cm).
 */
function dressUp(scene: THREE.Object3D, top: string, look: Look, color: string, style: AvatarStyle) {
  const bone = (n: string) => scene.getObjectByName("mixamorig" + n);
  const mat = (c: string) => {
    const m = partMaterial(c, style);
    m.side = THREE.DoubleSide;
    return m;
  };
  const ink = style === "real" ? null : style === "cute" ? "#5a3d2b" : style === "retro" ? "#2b1a10" : "#151515";
  const add = (parent: THREE.Object3D | undefined, m: THREE.Mesh, outline = true) => {
    if (!parent) return;
    parent.add(m);
    if (ink && outline) {
      const o = inkShell(m, 1, ink);
      // thicker around, not longer (the ends would draw dark rings at the joints again)
      const g = style === "retro" ? 1.12 : 1.07;
      o.scale.set(m.scale.x * g, m.scale.y * (m.geometry.type === "CylinderGeometry" ? 1 : g), m.scale.z * g);
      parent.add(o);
    }
  };
  const shirt = top === "raincoat" ? "#f2c21b" : top === "uniform" ? "#212b52" : top === "suit" ? SUIT : look.shirt;
  const longSleeves = ["hoodie", "uniform", "raincoat", "suit", "gown", "hanbok"].includes(top);
  const sleeve = mat(shirt);
  for (const [side, axis] of [["Left", "x+"], ["Right", "x-"]] as const) {
    add(bone(side + "Arm"), ball(8, sleeve), false); // shoulder joint
    if (longSleeves) {
      add(bone(side + "Arm"), tube(28.5, 7.6, 6.6, sleeve, axis, -1));
      add(bone(side + "ForeArm"), ball(6.7, sleeve), false);
      // hanbok: wide, gently curved sleeves; others a plain cuff at the wrist
      add(bone(side + "ForeArm"), tube(27, top === "hanbok" ? 8.2 : 6.5, top === "hanbok" ? 9.4 : 5.6, sleeve, axis));
      if (top === "hanbok" || top === "suit") add(bone(side + "ForeArm"), tube(2.4, 5.9, 5.9, mat(top === "hanbok" ? "#f4f1ea" : "#f2f2f2"), axis, 26.4), false);
    } else add(bone(side + "Arm"), tube(13, 7.8, 7.2, sleeve, axis, -1));
  }
  // The body: two shells (hips, chest) that hide the mannequin's torso, its waist ring and seams.
  const inkGrow = style === "retro" ? 1.4 : style === "cute" ? 0.55 : 0.8;
  const shell = (parent: string, levels: Ring[], c: string) => {
    const p = bone(parent);
    if (!p) return;
    const b = BONE_AT[parent];
    const m = new THREE.Mesh(ringStack(levels, b, 0), mat(c));
    m.castShadow = true;
    p.add(m);
    if (ink) p.add(new THREE.Mesh(ringStack(levels, b, inkGrow), new THREE.MeshBasicMaterial({ color: ink, side: THREE.BackSide })));
  };
  const lowerC = top === "overalls" ? "#3d6199" : shirt;
  if (top !== "gown" && top !== "hanbok") shell("Hips", HIPS_RINGS, lowerC);
  shell("Spine1", CHEST_RINGS, shirt);
  // front details, flat on the chest (Spine1 frame; z = front of the shell at that height)
  const front = (wy: number) => frontZ(wy) - BONE_AT.Spine1[1] + 0.3;
  const flat = (w: number, y0: number, y1: number, c: string, x = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, y1 - y0, 0.6), mat(c));
    m.position.set(x, (y0 + y1) / 2 - BONE_AT.Spine1[0], front((y0 + y1) / 2));
    m.rotation.z = rz;
    m.rotation.x = Math.atan2(frontZ(y1) - frontZ(y0), y1 - y0) * -1; // lie along the chest's slope
    bone("Spine1")?.add(m);
    return m;
  };
  if (top === "suit" || top === "uniform") {
    flat(7, 137, 150, "#f4f4f2"); // shirt
    flat(2.4, 127, 148, top === "suit" ? look.shirt : look.shirt); // tie in your colour
    if (top === "suit") for (const y of [124, 119]) flat(1.4, y, y + 1.4, "#111111", 3.5);
    else for (const s of [-1, 1]) flat(5, 145, 150, "#f4f4f2", s * 3.2, s * 0.5); // collar points
  }
  if (top === "overalls") {
    flat(15, 117, 133, "#3d6199"); // bib
    for (const s of [-1, 1]) flat(2.6, 128, 147, "#3d6199", s * 6.5);
  }
  if (top === "hoodie") flat(13, 112, 120, "#" + new THREE.Color(shirt).multiplyScalar(0.8).getHexString());
  if (top === "raincoat") for (const y of [118, 126, 134, 142]) flat(1.6, y, y + 1.6, "#3a3a3a", 1.5);
  if (top === "hanbok") {
    for (const s of [-1, 1]) flat(2.4, 136, 151, "#f6f3ec", s * 2.8, s * 0.55); // white collar band (dongjeong)
  }
  // trouser legs (none under skirts and the short dress)
  const pants = top === "overalls" ? "#3d6199" : top === "uniform" ? "#6b6d77" : top === "suit" ? SUIT : top === "raincoat" ? look.pants : look.pants;
  if (!["dress", "gown", "hanbok"].includes(top)) {
    const pm = mat(pants);
    // seat of the trousers over the hip joints
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(15.2, 16.6, 16, 18), pm);
    seat.position.y = -3;
    seat.scale.z = 0.8;
    add(bone("Hips"), seat, false);
    for (const side of ["Left", "Right"]) {
      add(bone(side + "UpLeg"), tube(46, 11.2, 9.4, pm, "y-", -2));
      add(bone(side + "Leg"), ball(9.4, pm), false);
      add(bone(side + "Leg"), tube(40, 9.2, 7.4, pm, "y-"));
    }
  }
  const skirt = (parent: string, len: number, r0: number, r1: number, c: string, y = 6) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, len, 24, 1, true), mat(c));
    m.position.y = -len / 2 + y;
    m.castShadow = true;
    add(bone(parent), m);
  };
  if (top === "dress") skirt("Hips", 34, 15, 25, look.skirt);
  if (top === "raincoat") skirt("Hips", 44, 15, 21, "#f2c21b");
  if (top === "suit") skirt("Hips", 20, 15.5, 17.5, SUIT, 8); // jacket hem over the hips
  if (top === "gown") {
    skirt("Hips", 96, 15, 40, look.skirt, 6);
    const belt = new THREE.Mesh(new THREE.TorusGeometry(15, 1.4, 6, 24), mat(look.shirt));
    belt.rotation.x = Math.PI / 2;
    belt.position.y = 6;
    add(bone("Hips"), belt, false);
  }
  if (top === "hanbok") {
    // chima tied above the chest, falling to the ankles; goreum (long ribbons) at the jacket front
    skirt("Spine1", 118, 15.5, 42, look.skirt, 8);
    const rib = mat(look.skirt);
    for (const [x, len, rz] of [[1.5, 22, 0.08], [-1.5, 17, -0.1]] as const) {
      const r = new THREE.Mesh(new THREE.BoxGeometry(2.6, len, 0.8), rib);
      r.position.set(x, 4 - len / 2, 13.5);
      r.rotation.z = rz;
      add(bone("Spine2"), r, false);
    }
    const knot = ball(2.2, rib);
    knot.position.set(0, 4, 13.6);
    add(bone("Spine2"), knot, false);
  }
  const neck = bone("Neck");
  if (neck && (top === "hoodie" || top === "raincoat")) {
    const hood = new THREE.Mesh(new THREE.SphereGeometry(11, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6), mat(top === "raincoat" ? "#f8cd2e" : color));
    hood.position.set(0, 4, -8);
    hood.rotation.x = -1.9;
    hood.scale.set(1.1, 1, 0.7);
    add(neck, hood, false);
  }
}

function HumanModel({ color, riding, arm, hand, seed = "", outfit }: Props) {
  const model = useLoader(GLTFLoader, URL, withMeshopt) as GLTF;
  const style = useAvatarStyle();
  const root = useRef<THREE.Group>(null);
  const top = outfit?.top ?? "tee";
  const hat = outfit?.hat ?? "none";
  const hairKind = outfit?.hair ?? "short";

  const { scene, scale } = useMemo(() => {
    const scene = cloneSkinned(model.scene) as THREE.Group;
    model.scene.updateMatrixWorld(true); // the rig's own scale (e.g. 0.01) must be in the bounds
    const box = new THREE.Box3().setFromObject(model.scene, true);
    // cute: a smaller, chibi body (the head is made bigger below)
    const scale = (HEIGHT / Math.max(0.01, box.max.y - box.min.y)) * (style === "cute" ? 0.8 : style === "retro" ? 0.96 : 1);
    const h = hash(seed);
    const look: Look = { skin: SKIN[h % SKIN.length], shirt: color, pants: PANTS[(h >>> 3) % PANTS.length], shoes: "#f2f2f0", hair: HAIR[(h >>> 6) % HAIR.length], top: TOP_ID[top] ?? 0, skirt: top === "hanbok" ? CHIMA[(h >>> 9) % CHIMA.length] : "#" + new THREE.Color(color).multiplyScalar(0.78).getHexString() };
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
    dressUp(scene, top, look, color, style);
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
          const spiky = hairKind === "short" || hairKind === "buzz";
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
          for (const [x, y, z, rz, rx] of !spiky ? [] : hat === "none" ? spikes : spikes.filter((q) => q[2] > 5)) {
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
      if (style === "real") {
        // readable eyes: white, brown iris, dark pupil
        const iris = new THREE.MeshStandardMaterial({ color: "#4a2f1d", roughness: 0.4 });
        for (const e of eyes) {
          e.material = new THREE.MeshStandardMaterial({ color: "#f7f4ef", roughness: 0.35 });
          e.scale.set(1.3, 1.05, 0.5);
          const i = new THREE.Mesh(new THREE.SphereGeometry(0.85, 10, 8), iris);
          i.position.z = 1.3;
          i.scale.set(1, 1.15, 0.45);
          e.add(i);
        }
        const brow = new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.8 });
        for (const x of [-1, 1]) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.8, 0.8), brow);
          b.position.set(x * 4.1, 13.9, 13.4);
          b.rotation.z = x * -0.08;
          head.add(b);
        }
      }
      // nose and a smiling mouth (all styles; the face sits at z ≈ 13.7 cm in front of the head bone)
      const skinDark = new THREE.Color(look.skin).multiplyScalar(style === "real" ? 0.85 : 0.72);
      const nose = new THREE.Mesh(new THREE.SphereGeometry(style === "cute" ? 0.9 : 1.3, 10, 8), style === "real" ? new THREE.MeshStandardMaterial({ color: skinDark, roughness: 0.6 }) : new THREE.MeshBasicMaterial({ color: skinDark }));
      nose.position.set(0, style === "cute" ? 7.4 : 7.6, 14.2);
      nose.scale.set(0.9, 1.2, style === "retro" ? 1.1 : 0.8);
      const mr = style === "cute" ? 1.8 : style === "retro" ? 2.9 : 2.3;
      const lips = style === "real" ? new THREE.MeshStandardMaterial({ color: "#8a3b3b", roughness: 0.5 }) : new THREE.MeshBasicMaterial({ color: style === "cute" ? "#a8434a" : style === "retro" ? "#3a1a12" : "#5a1f1f" });
      const mouth = new THREE.Mesh(new THREE.TorusGeometry(mr, style === "retro" ? 0.55 : 0.42, 6, 18, Math.PI), lips);
      mouth.rotation.z = Math.PI; // the lower half of a ring: a smile
      mouth.position.set(0, style === "cute" ? 4.6 : 4.2, 13.9);
      mouth.name = "mouth";
      nose.name = "nose";
      head.add(hair, fringe, ...eyes, nose, mouth);
      // the picked hairstyle: extra pieces around the base cap
      if (hairKind === "buzz") {
        hair.scale.multiply(new THREE.Vector3(0.97, 0.82, 0.98));
        fringe.visible = false;
      }
      const ink = style === "real" ? null : style === "cute" ? "#5a3d2b" : style === "retro" ? "#2b1a10" : "#151515";
      for (const m of hairPieces(hairKind, hairMat, hat !== "none")) {
        m.castShadow = true;
        head.add(m);
        if (ink) head.add(inkShell(m, style === "cute" ? 1.04 : 1.07, ink));
      }
      if (hat !== "none") head.add(makeHat(hat, color, style));
    }
    if (import.meta.env.VITE_MV_DEBUG === "1") ((window as unknown as { __mvHumans?: object[] }).__mvHumans ??= []).push({ seed, top, scene }); // tests: inspect avatars
    return { scene, scale };
  }, [model, color, seed, style, top, hat, hairKind]);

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
