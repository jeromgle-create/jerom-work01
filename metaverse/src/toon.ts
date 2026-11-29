// "웹툰 스타일" for avatars: cel shading (3 flat light bands) and black ink outlines, toggled per
// viewer (remembered in this browser). Only people change; the world stays realistic.
import { useSyncExternalStore } from "react";
import * as THREE from "three";

const KEY = "mv-toon";
const read = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};
let on = read();
const listeners = new Set<() => void>();
export const toonOn = () => on;
export function setToon(v: boolean) {
  on = v;
  try {
    localStorage.setItem(KEY, v ? "1" : "0");
  } catch {
    /* private mode: just this visit */
  }
  listeners.forEach((f) => f());
}
export function useToon() {
  return useSyncExternalStore(
    (f) => (listeners.add(f), () => void listeners.delete(f)),
    () => on,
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

/**
 * Ink outline for a skinned mesh: a back-face copy pushed out along the (skinned) normals, sharing
 * the geometry and skeleton, so it bends with the body. `width` is in the mesh's own units.
 */
export function inkOutline(m: THREE.SkinnedMesh, width: number) {
  const mat = new THREE.MeshBasicMaterial({ color: "#151515", side: THREE.BackSide });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.inkWidth = { value: width };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float inkWidth;")
      .replace("#include <skinning_vertex>", "#include <skinning_vertex>\ntransformed += normalize(objectNormal) * inkWidth;");
  };
  mat.customProgramCacheKey = () => `ink-${width}`;
  const o = new THREE.SkinnedMesh(m.geometry, mat);
  o.bind(m.skeleton, m.bindMatrix);
  o.frustumCulled = false;
  o.castShadow = false;
  o.name = `${m.name}-ink`;
  return o;
}

/** Ink shell for a plain mesh (hair): a slightly bigger back-face copy. */
export function inkShell(m: THREE.Mesh, grow = 1.08) {
  const o = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: "#151515", side: THREE.BackSide }));
  o.position.copy(m.position);
  o.rotation.copy(m.rotation);
  o.scale.copy(m.scale).multiplyScalar(grow);
  return o;
}
