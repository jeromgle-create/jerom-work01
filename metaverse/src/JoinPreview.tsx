// The join screen's turning 3D preview of the avatar being picked ("auto" parts show a sample).
import { useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import Human from "./Human";
import { dprFor } from "./quality";
import { PARTS, SLOTS, seededOutfit } from "../shared/outfits.js";
import type { Outfit } from "./types";

function Turning({ outfit, color }: { outfit: Outfit; color: string }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => g.current && (g.current.rotation.y += dt * 0.6));
  return (
    <group ref={g}>
      <Human color={color} seed="preview" outfit={outfit} fallback={null} />
    </group>
  );
}

export default function JoinPreview({ outfit, color, name }: { outfit: Record<string, string>; color: string; name: string }) {
  const gender = outfit.gender === "m" ? "m" : "f";
  const sample = seededOutfit(`${gender}${name}`) as Outfit;
  const o = { gender } as Outfit;
  for (const s of SLOTS as (keyof Outfit)[]) {
    const list = PARTS[gender][s as "head"];
    o[s] = list.some((p) => p.id === outfit[s]) ? outfit[s] : sample.gender === gender ? sample[s] : list[0].id;
  }
  return (
    <div className="join-preview" aria-label="캐릭터 미리보기">
      <Canvas dpr={dprFor([1, 1.5])} camera={{ position: [0, 1.2, 2.6], fov: 34 }} onCreated={({ camera }) => camera.lookAt(0, 0.92, 0)}>
        <hemisphereLight args={["#ffffff", "#7a7066", 1.6]} />
        <directionalLight position={[2, 3, 3]} intensity={2.2} />
        <Turning outfit={o} color={color} />
      </Canvas>
    </div>
  );
}
