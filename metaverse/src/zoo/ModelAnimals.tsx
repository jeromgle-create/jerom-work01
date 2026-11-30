// Farm and deer-forest animals: real animated models from Quaternius' CC0 "Ultimate Animated Animals"
// pack (public/models/animals/*.glb, built by scripts/animals). Like the zoo's drawn animals they walk
// their pen, ease to a stop and graze; here the model's own Walk / Eating / Idle clips play, blended
// by how fast the animal is going. Each model loads on its own, so a slow file holds up nothing else.
import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";

export type ModelSpec = { file: string; h: number };
const withMeshopt = (l: GLTFLoader) => void l.setMeshoptDecoder(MeshoptDecoder);

type Walker = { i: number; n: number; rect: [number, number, number, number]; speed: number };

function ModelAnimal({ spec, walk }: { spec: ModelSpec; walk: Walker }) {
  const gltf = useLoader(GLTFLoader, `/models/animals/${spec.file}.glb`, withMeshopt) as GLTF;
  const { scene, scale } = useMemo(() => {
    const s = cloneSkinned(gltf.scene) as THREE.Group;
    s.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.frustumCulled = false; // skinned bounds don't follow the animation
      }
    });
    gltf.scene.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(gltf.scene, true);
    return { scene: s, scale: spec.h / Math.max(0.01, b.max.y - b.min.y) };
  }, [gltf, spec.h]);
  const mixer = useMemo(() => new THREE.AnimationMixer(scene), [scene]);
  const acts = useMemo(() => {
    const get = (...names: string[]) => {
      const clip = gltf.animations.find((c) => names.includes(c.name));
      if (!clip) return null;
      const a = mixer.clipAction(clip);
      a.play();
      a.setEffectiveWeight(0);
      return a;
    };
    return { walk: get("Walk"), eat: get("Eating"), idle: get("Idle") };
  }, [gltf, mixer]);
  useEffect(() => () => void mixer.stopAllAction(), [mixer]);
  const ref = useRef<THREE.Group>(null);
  const [x0, x1, z0, z1] = walk.rect;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  const rx = (x1 - x0) / 2 - 2;
  const rz = (z1 - z0) / 2 - 2;
  const w = 0.16 + ((walk.i * 37) % 10) / 100;
  const ph = walk.i * 2.3;
  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    // progress d/dt = speed · (1 + cos): walk, slow down, stand and graze, walk on
    const a = walk.speed * (t + Math.sin(t * w + ph) / w) + (walk.i * Math.PI * 2) / walk.n;
    const moving = (1 + Math.cos(t * w + ph)) / 2;
    const r = 0.45 + 0.4 * Math.sin(walk.i * 1.7 + 0.5);
    g.position.set(cx + Math.cos(a) * rx * r, 0, cz + Math.sin(a) * rz * r);
    g.rotation.y = -a; // the models face +z: along the path
    const wW = THREE.MathUtils.smoothstep(moving, 0.15, 0.5);
    acts.walk?.setEffectiveWeight(wW);
    acts.walk?.setEffectiveTimeScale(0.5 + moving * 0.7);
    // standing still: mostly grazing, sometimes just looking round
    const still = 1 - wW;
    const grazing = Math.sin(t * 0.13 + ph) > -0.3 ? 1 : 0;
    acts.eat?.setEffectiveWeight(still * grazing);
    acts.idle?.setEffectiveWeight(still * (1 - grazing) + (acts.eat ? 0 : still * grazing));
    mixer.update(Math.min(dt, 0.1));
  });
  return (
    <group ref={ref}>
      <primitive object={scene} scale={scale} />
    </group>
  );
}

/** All the model animals of one pen. */
export function ModelPen({ rect, models, speed = 0.07 }: { rect: [number, number, number, number]; models: ModelSpec[]; speed?: number }) {
  return (
    <>
      {models.map((m, i) => (
        <Suspense key={i} fallback={null}>
          <ModelAnimal spec={m} walk={{ i, n: models.length, rect, speed }} />
        </Suspense>
      ))}
    </>
  );
}
