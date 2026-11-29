// The museum's entrance gate: two stone pillars with banners, a lintel with the name in big letters on
// both faces, and the door mat (a ZONE_DOORS portal) between the pillars. Stands in the park's entrance
// plaza and on the school field; `x`, `z` are in the zone's own (local) coordinates, `w` = pillar spacing.
import { Box, Sign, box, type Collider } from "../parts";
import { materials } from "../look";
import { MUSEUM_NAME } from "../../shared/layout.js";

const H = 4.4;

export function MuseumGate({ x, z, w }: { x: number; z: number; w: number }) {
  const M = materials();
  return (
    <group position={[x, 0, z]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[(s * w) / 2, 0, 0]}>
          <Box p={[0, 0.15, 0]} s={[1.4, 0.3, 1.4]} c="#bfb8a8" />
          <mesh position={[0, H / 2, 0]} castShadow material={M.stone}>
            <boxGeometry args={[1, H, 1]} />
          </mesh>
          {/* banner hanging on the front of each pillar */}
          <Box p={[0, 2.5, 0.53]} s={[0.7, 2.6, 0.04]} c="#8e2c2c" />
          <Box p={[0, 3.85, 0.56]} s={[0.8, 0.08, 0.06]} c="#c9a227" />
        </group>
      ))}
      <mesh position={[0, H + 0.6, 0]} castShadow material={M.stone}>
        <boxGeometry args={[w + 2, 1.2, 1.3]} />
      </mesh>
      <Box p={[0, H + 1.32, 0]} s={[w + 2.6, 0.24, 1.6]} c="#3d3a35" />
      {/* the name, big, on the south face (towards the camera) and the north face */}
      <Sign p={[0, H + 0.6, 0.66]} size={[w + 1.6, 1.0]} text={MUSEUM_NAME} bg="#2f3e46" fg="#ffffff" />
      <Sign p={[0, H + 0.6, -0.66]} ry={Math.PI} size={[w + 1.6, 1.0]} text={MUSEUM_NAME} bg="#2f3e46" fg="#ffffff" />
      <Sign p={[0, H - 0.45, 0.62]} size={[3.6, 0.5]} text="가상 전시관 · ▲ 들어가기" bg="#c9a227" fg="#2f3e46" />
    </group>
  );
}

/** The two pillars (with their bases) as colliders, in the same local coordinates. */
export const gateColliders = (x: number, z: number, w: number): Collider[] => [box(x - w / 2, z, 1.4, 1.4), box(x + w / 2, z, 1.4, 1.4)];

