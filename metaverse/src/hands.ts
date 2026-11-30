// Where each person's right hand is (world space, the grip point), written by Human every frame for
// avatars that pass `hand`. Cups and cookies follow it while carried or lifted to the mouth.
import * as THREE from "three";

export const hands = new Map<string, THREE.Vector3>();

/**
 * Things carried in a hand (cups, plates): Human calls each follower right after it poses the arm, in
 * the same frame, with the grip frame (world matrix: origin in the palm, upright, turned with the body),
 * so a carried thing never lags behind the hand. Cafe.tsx registers / removes followers as drinks change.
 */
export const handFollowers = new Map<string, Map<object, (grip: THREE.Matrix4) => void>>();
export function follow(hand: string, key: object, fn: (grip: THREE.Matrix4) => void) {
  let m = handFollowers.get(hand);
  if (!m) handFollowers.set(hand, (m = new Map()));
  m.set(key, fn);
}
export function unfollow(hand: string, key: object) {
  handFollowers.get(hand)?.delete(key);
}

/** Right-arm pose weights (0..1): hold = carrying a cup, table = seated hand on the table, mouth = drinking. */
export type ArmPose = { hold?: number; table?: number; mouth?: number };

/**
 * A limb pose: where the upper bone (shoulder → elbow, hip → knee) and the lower bone (elbow → wrist,
 * knee → ankle) point, in the body's frame: x = the limb's own side (outward), y = up, z = forward.
 * Human aims the bones there on top of the clip, so the same numbers fit any humanoid rig.
 */
export type Aim = { up: number[]; low: number[] };

export const ARM = {
  /** carrying a cup: upper arm down by the side, forearm level in front */
  hold: { up: [0.12, -1, 0.18], low: [-0.12, 0.05, 1] },
  /** seated, the hand on the table in front */
  table: { up: [0.1, -0.75, 0.65], low: [-0.15, -0.05, 1] },
  /** drinking: elbow forward and out, the hand up in front of the mouth */
  mouth: { up: [0.35, -0.55, 0.75], low: [-0.55, 0.8, 0.25] },
  /** seated with nothing in the hand: forearm resting on the thigh */
  lap: { up: [0.1, -1, 0.3], low: [-0.05, -0.35, 1] },
  /** seated legs: thighs forward, shins straight down */
  sit: { up: [0.06, -0.05, 1], low: [0, -1, 0.05] },
  /** grip point between the wrist (0) and the knuckles (1) */
  grip: 0.55,
  /** how far in front of the palm the held thing's centre is (metres: about a cup's radius) */
  palm: 0.035,
};
