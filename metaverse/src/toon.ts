// "웹툰 스타일" for avatars: cel shading (3 flat light bands) and black ink outlines, toggled per
// viewer (remembered in this browser). Only people change; the world stays realistic.
import { useSyncExternalStore } from "react";
import * as THREE from "three";

/**
 * Avatar drawing style: realistic, webtoon (cel + ink), cute anime (chibi, pastel, soft lines) or
 * retro anime (a generic 1970s-80s TV-cartoon look: two flat bands, bold brown lines, faded warm colours).
 */
export type AvatarStyle = "real" | "toon" | "cute" | "retro";
export const STYLES: { id: AvatarStyle; label: string }[] = [
  { id: "real", label: "사실적" },
  { id: "toon", label: "웹툰" },
  { id: "cute", label: "애니풍" },
  { id: "retro", label: "레트로 애니" },
];
const KEY = "mv-style";
const read = (): AvatarStyle => {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "toon" || v === "cute" || v === "retro" || v === "real") return v;
    return localStorage.getItem("mv-toon") === "1" ? "toon" : "real"; // the earlier on/off switch
  } catch {
    return "real";
  }
};
let style: AvatarStyle = read();
const listeners = new Set<() => void>();
export const avatarStyle = () => style;
export const toonOn = () => style !== "real";
export function setAvatarStyle(v: AvatarStyle) {
  style = v;
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode: just this visit */
  }
  listeners.forEach((f) => f());
}
/** Next style for the top-bar button. */
export const nextStyle = () => setAvatarStyle(STYLES[(STYLES.findIndex((s) => s.id === style) + 1) % STYLES.length].id);
export function useAvatarStyle() {
  return useSyncExternalStore(
    (f) => (listeners.add(f), () => void listeners.delete(f)),
    () => style,
  );
}

let ramp: THREE.DataTexture | null = null;
/** Three light bands: shadow, mid, lit (nearest filtering keeps the steps sharp). */
export function toonRamp() {
  if (!ramp) {
    ramp = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
  }
  return ramp;
}
let softRamp: THREE.DataTexture | null = null;
/** Cute style: four gentle bands, never dark (watercolour-like). */
export function softToonRamp() {
  if (!softRamp) {
    softRamp = new THREE.DataTexture(new Uint8Array([185, 215, 238, 255]), 4, 1, THREE.RedFormat);
    softRamp.minFilter = softRamp.magFilter = THREE.NearestFilter;
    softRamp.needsUpdate = true;
  }
  return softRamp;
}

let flat: THREE.DataTexture | null = null;
/** Retro anime: just two bands (one shadow step), like painted animation cels. */
export function flatRamp() {
  if (!flat) {
    flat = new THREE.DataTexture(new Uint8Array([178, 255]), 2, 1, THREE.RedFormat);
    flat.minFilter = flat.magFilter = THREE.NearestFilter;
    flat.needsUpdate = true;
  }
  return flat;
}
/** The light-band texture for a non-realistic style. */
export const rampFor = (s: AvatarStyle) => (s === "cute" ? softToonRamp() : s === "retro" ? flatRamp() : toonRamp());

/**
 * Ink outline for a skinned mesh: a back-face copy pushed out along the (skinned) normals, sharing
 * the geometry and skeleton, so it bends with the body. `width` is in the mesh's own units.
 */
export function inkOutline(m: THREE.SkinnedMesh, width: number, color = "#151515") {
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.inkWidth = { value: width };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float inkWidth;")
      .replace("#include <skinning_vertex>", "#include <skinning_vertex>\ntransformed += normalize(objectNormal) * inkWidth;");
  };
  mat.customProgramCacheKey = () => `ink-${width}-${color}`;
  const o = new THREE.SkinnedMesh(m.geometry, mat);
  o.bind(m.skeleton, m.bindMatrix);
  o.frustumCulled = false;
  o.castShadow = false;
  o.name = `${m.name}-ink`;
  return o;
}

/** Ink shell for a plain mesh (hair): a slightly bigger back-face copy. */
export function inkShell(m: THREE.Mesh, grow = 1.08, color = "#151515") {
  const o = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color, side: THREE.BackSide }));
  o.position.copy(m.position);
  o.rotation.copy(m.rotation);
  o.scale.copy(m.scale).multiplyScalar(grow);
  return o;
}
