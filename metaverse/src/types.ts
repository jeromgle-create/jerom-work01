export type Outfit = { gender: string; head: string; top: string; legs: string; feet: string };

export type Player = {
  id: string;
  name: string;
  color: string;
  /** avatar picked on joining: body type and the character each part comes from (shared/outfits.js) */
  outfit?: Outfit;
  x: number;
  z: number;
  ry: number;
  voice?: boolean;
  muted?: boolean;
  ride?: { ride: number; dir: "ab" | "ba"; start: number; vehicle: string; seat: number } | null;
  cafe?: { seat: number | null; order: import("./net").CafeOrder | null } | null;
};
export type ChatScope = "near" | "group" | "all";
export type ChatMsg = {
  id?: string;
  name?: string;
  color?: string;
  text: string;
  ts: number;
  system?: boolean;
  scope?: ChatScope;
  groupId?: string;
  recipients?: number; // near chat: how many people (including the sender) received it
};
export type Member = { id: string; name: string; color: string };
