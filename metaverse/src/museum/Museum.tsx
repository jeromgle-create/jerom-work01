// The museum's 3D artifacts (floor M1): each real scan stands on its pedestal (built by the gallery
// room builder in Interior.tsx), small ones under a glass case. Models load only in the museum and
// each on its own, so a slow file never holds up the rest.
import { Suspense, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { FLOOR_BY_ID } from "../zones";
import { GALLERIES, SOURCE, collectionUrl, type Exhibit } from "./exhibits";
import { selfPos } from "../net";
import { LOW_GFX, dprFor } from "../quality";

const withMeshopt = (l: GLTFLoader) => void l.setMeshoptDecoder(MeshoptDecoder);
export const MUSEUM_FLOOR = "M1";

let glassMat: THREE.Material | null = null;
const glass = () =>
  (glassMat ??= new THREE.MeshPhysicalMaterial({ color: "#eef6fb", transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, depthWrite: false }));

/** Scans of thin pieces (a crown's sheet metal) are open shells: draw both faces. */
function twoSided(m: THREE.Mesh) {
  const mat = m.material as THREE.MeshStandardMaterial;
  mat.side = THREE.DoubleSide;
}

/** World-floor-local position of an exhibit (Interior's group is at the floor centre). */
function where(room: string, e: Exhibit) {
  const r = FLOOR_BY_ID[MUSEUM_FLOOR].rooms.find((q) => q.name === room)!;
  return { x: (r.minX + r.maxX) / 2 + e.x, z: (r.minZ + r.maxZ) / 2 + e.z };
}

function Artifact({ e, room }: { e: Exhibit; room: string }) {
  const gltf = useLoader(GLTFLoader, `/models/museum/${e.id}.glb`, withMeshopt) as GLTF;
  const { scene, h } = useMemo(() => {
    const s = gltf.scene.clone(true);
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
        twoSided(m);
      }
    });
    const b = new THREE.Box3().setFromObject(s);
    return { scene: s, h: b.max.y - b.min.y };
  }, [gltf]);
  const p = where(room, e);
  const w = 0.7;
  return (
    <group position={[p.x, e.base, p.z]}>
      <primitive object={scene} rotation-y={e.ry ?? 0} />
      {e.glass && (
        <mesh position={[0, (h + 0.12) / 2, 0]} material={glass()}>
          <boxGeometry args={[w - 0.04, h + 0.12, w - 0.04]} />
        </mesh>
      )}
    </group>
  );
}

export function MuseumExhibits() {
  return (
    <>
      {GALLERIES.flatMap((g) =>
        g.exhibits.map((e) => (
          <Suspense key={e.id} fallback={null}>
            <Artifact e={e} room={g.room} />
          </Suspense>
        )),
      )}
    </>
  );
}

/** Close-up of one artifact in the card: turns slowly, drag to turn it, pinch / wheel to zoom. */
function CloseUpModel({ id }: { id: string }) {
  const gltf = useLoader(GLTFLoader, `/models/museum/${id}.glb`, withMeshopt) as GLTF;
  const { camera, gl } = useThree();
  const { scene, size, centre } = useMemo(() => {
    const s = gltf.scene.clone(true);
    s.traverse((o) => (o as THREE.Mesh).isMesh && twoSided(o as THREE.Mesh));
    const b = new THREE.Box3().setFromObject(s);
    return { scene: s, size: b.getSize(new THREE.Vector3()), centre: b.getCenter(new THREE.Vector3()) };
  }, [gltf]);
  const controls = useMemo(() => {
    const c = new OrbitControls(camera, gl.domElement);
    c.enablePan = false;
    c.autoRotate = true;
    c.autoRotateSpeed = 1.6;
    c.enableDamping = true;
    return c;
  }, [camera, gl]);
  useEffect(() => {
    const r = Math.max(size.x, size.y, size.z);
    controls.target.copy(centre);
    // flat pieces (a bronze plate, a dagger lying in its case) are seen from above, the rest from the front
    const flat = size.y < r * 0.3;
    camera.position.set(centre.x, centre.y + r * (flat ? 1.5 : 0.25), centre.z + r * (flat ? 1.1 : 1.9));
    camera.near = r / 100;
    camera.far = r * 50;
    (camera as THREE.PerspectiveCamera).updateProjectionMatrix();
    controls.minDistance = r * 0.25; // close enough to see glaze cracks and inlay
    controls.maxDistance = r * 5;
    controls.zoomSpeed = 1.2;
    controls.update();
    return () => controls.dispose();
  }, [controls, camera, size, centre]);
  useFrame(() => controls.update());
  // test builds: how far the close-up camera is from the artifact (zoom checks)
  useEffect(() => {
    if (import.meta.env.VITE_MV_DEBUG !== "1") return;
    const w = window as unknown as { __mvCloseUp?: Record<string, () => number> };
    (w.__mvCloseUp ??= {})[gl.domElement.closest(".museum-full") ? "big" : "card"] = () => camera.position.distanceTo(controls.target);
  }, [camera, controls, gl]);
  return <primitive object={scene} />;
}
function CloseUp({ id, big, onExpand }: { id: string; big?: boolean; onExpand?: () => void }) {
  return (
    <div className={big ? "museum-view big" : "museum-view"}>
      <Canvas key={id} dpr={dprFor([1, 1.5])} camera={{ fov: 35 }} gl={{ antialias: !LOW_GFX }}>
        <hemisphereLight args={["#ffffff", "#5b524a", 1.5]} />
        <directionalLight position={[2, 3, 2]} intensity={2.2} />
        <directionalLight position={[-2, 1, -1]} intensity={0.5} />
        <Suspense fallback={null}>
          <CloseUpModel id={id} />
        </Suspense>
      </Canvas>
      <span className="museum-hint">{big ? "한 손가락: 돌리기 · 두 손가락 벌리기/오므리기: 확대·축소" : "손가락·마우스로 돌려 보기 · 두 손가락으로 확대"}</span>
      {onExpand && (
        <button type="button" className="museum-expand" onClick={onExpand} aria-label="유물 크게 보기">
          ⛶ 크게 보기
        </button>
      )}
    </div>
  );
}

/** World position of every exhibit, for "what am I standing next to". */
const SPOTS = (() => {
  const f = FLOOR_BY_ID[MUSEUM_FLOOR];
  return GALLERIES.flatMap((g) => g.exhibits.map((e) => ({ e, ...where(g.room, e), x0: f.cx, z0: f.cz })));
})();

/** On-screen card for the nearest artifact (within 2.6 m): name, facts, the museum's text, source. */
export function MuseumInfo() {
  const [near, setNear] = useState<Exhibit | null>(null);
  // phones: a one-line button first (the lower screen is the thumb joystick), the card on a tap
  const phone = useMemo(() => !!window.matchMedia?.("(pointer: coarse)").matches, []);
  const [open, setOpen] = useState(false);
  const [full, setFull] = useState(false); // the 3D close-up over the whole screen
  useEffect(() => (setOpen(false), setFull(false)), [near]);
  useEffect(() => {
    const id = setInterval(() => {
      let best: Exhibit | null = null;
      let bd = 2.6;
      for (const s of SPOTS) {
        const d = Math.hypot(selfPos.x - (s.x0 + s.x), selfPos.z - (s.z0 + s.z));
        if (d < bd) (bd = d), (best = s.e);
      }
      setNear((prev) => (prev === best ? prev : best));
    }, 250);
    return () => clearInterval(id);
  }, []);
  if (!near) return null;
  if (phone && !open)
    return (
      <button type="button" className="museum-pill" onClick={() => setOpen(true)}>
        🏺 {near.name} · 자세히 보기
      </button>
    );
  return (
    <aside className={phone ? "museum-card phone" : "museum-card"} aria-live="polite">
      {phone && (
        <button type="button" className="museum-close" onClick={() => setOpen(false)} aria-label="닫기">
          ✕
        </button>
      )}
      <CloseUp id={near.id} onExpand={() => setFull(true)} />
      {full &&
        createPortal(
          <div className="museum-full" role="dialog" aria-label={`${near.name} 크게 보기`}>
            <div className="museum-full-head">
              <b>{near.name}</b>
              <button type="button" className="museum-full-close" onClick={() => setFull(false)} aria-label="크게 보기 닫기">
                ✕ 닫기
              </button>
            </div>
            <CloseUp id={near.id} big />
          </div>,
          document.body,
        )}
      <h3>{near.name}</h3>
      <p className="museum-facts">
        {[near.era.replace("한국 - ", ""), near.material, near.size, near.designation].filter(Boolean).join(" · ")}
      </p>
      {near.text && <p className="museum-text">{near.text}</p>}
      <p className="museum-src">
        {SOURCE} ·{" "}
        <a href={collectionUrl(near.relic)} target="_blank" rel="noreferrer">
          소장품 정보
        </a>
      </p>
    </aside>
  );
}
