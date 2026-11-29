// What a visitor picks on the join screen (shared by the client and the server, which validates it).
// Avatars are built from the parts of Quaternius' CC0 modular characters (public/models/avatars):
// a body type, then a head (face + hair), a top, legs and shoes, each taken from one of the pack's
// characters (ids are the character names in the kit). "auto" is resolved by the server, so everyone
// sees the same avatar.
export const GENDERS = [
  { id: "m", name: "남자", icon: "👦" },
  { id: "f", name: "여자", icon: "👧" },
];
export const PARTS = {
  m: {
    head: [
      { id: "Casual_2", name: "갈색 짧은머리" },
      { id: "Suit", name: "검은 가르마" },
      { id: "Beach", name: "곱슬머리" },
      { id: "Adventurer", name: "긴머리·수염" },
      { id: "Punk", name: "빨간 모히칸" },
      { id: "Farmer", name: "카우보이모자" },
      { id: "Worker", name: "안전모" },
    ],
    top: [
      { id: "Casual_2", name: "티셔츠" },
      { id: "Casual_Hoodie", name: "스웨터" },
      { id: "Suit", name: "정장 재킷" },
      { id: "Beach", name: "민소매" },
      { id: "Farmer", name: "멜빵 셔츠" },
      { id: "Worker", name: "형광 조끼" },
      { id: "Punk", name: "가죽 조끼" },
      { id: "Adventurer", name: "배낭 셔츠" },
    ],
    legs: [
      { id: "Casual_2", name: "청바지" },
      { id: "Casual_Hoodie", name: "면바지" },
      { id: "Suit", name: "정장 바지" },
      { id: "Beach", name: "반바지" },
      { id: "Farmer", name: "멜빵바지" },
      { id: "Worker", name: "작업 바지" },
      { id: "Punk", name: "찢어진 청바지" },
      { id: "Adventurer", name: "카고 바지" },
    ],
    feet: [
      { id: "Casual_2", name: "운동화" },
      { id: "Casual_Hoodie", name: "하이탑" },
      { id: "Suit", name: "구두" },
      { id: "Beach", name: "샌들" },
      { id: "Farmer", name: "부츠" },
      { id: "Worker", name: "작업화" },
      { id: "Adventurer", name: "등산화" },
    ],
  },
  f: {
    head: [
      { id: "Casual", name: "금발 단발" },
      { id: "Suit", name: "단정한 단발" },
      { id: "Formal", name: "빨간 올림머리" },
      { id: "Adventurer", name: "갈색 묶음머리" },
      { id: "Soldier", name: "짧은 갈색머리" },
      { id: "SciFi", name: "파란 브릿지" },
      { id: "Punk", name: "보라 모히칸" },
      { id: "Worker", name: "안전모" },
    ],
    top: [
      { id: "Casual", name: "티셔츠" },
      { id: "Formal", name: "원피스" },
      { id: "Suit", name: "정장 재킷" },
      { id: "Adventurer", name: "긴팔 셔츠" },
      { id: "Soldier", name: "반팔 셔츠" },
      { id: "SciFi", name: "점퍼" },
      { id: "Punk", name: "크롭티" },
      { id: "Worker", name: "형광 조끼" },
    ],
    legs: [
      { id: "Casual", name: "바지" },
      { id: "Formal", name: "원피스 치마" },
      { id: "Suit", name: "정장 바지" },
      { id: "Adventurer", name: "반바지" },
      { id: "Soldier", name: "카고 바지" },
      { id: "SciFi", name: "레깅스" },
      { id: "Punk", name: "찢어진 바지" },
      { id: "Worker", name: "작업 바지" },
    ],
    feet: [
      { id: "Casual", name: "운동화" },
      { id: "Formal", name: "플랫슈즈" },
      { id: "Suit", name: "구두" },
      { id: "Adventurer", name: "부츠" },
      { id: "SciFi", name: "롱부츠" },
      { id: "Worker", name: "작업화" },
    ],
  },
};
export const SLOTS = ["head", "top", "legs", "feet"];
export const SLOT_NAMES = { head: "머리·얼굴", top: "상의", legs: "하의", feet: "신발" };
const pick = (list) => list[Math.floor(Math.random() * list.length)].id;
const has = (list, id) => list.some((x) => x.id === id);
/** A valid avatar from what the client sent ("auto" or anything unknown → a random part). */
export function cleanOutfit(o) {
  const gender = has(GENDERS, o?.gender) ? o.gender : pick(GENDERS);
  const out = { gender };
  for (const s of SLOTS) out[s] = has(PARTS[gender][s], o?.[s]) ? o[s] : pick(PARTS[gender][s]);
  // a dress top goes with its skirt (the top alone ends at the waist)
  if (gender === "f" && out.top === "Formal" && o?.legs !== "Formal" && !has(PARTS.f.legs, o?.legs)) out.legs = "Formal";
  return out;
}
/** A stable avatar for someone who sent none (old clients, NPCs): picked from a seed string. */
export function seededOutfit(seed) {
  let h = 7;
  for (const c of String(seed)) h = (h * 31 + c.charCodeAt(0)) | 0;
  const r = (n) => ((h = (h * 1103515245 + 12345) | 0) >>> 8) % n;
  const gender = GENDERS[r(2)].id;
  const out = { gender };
  for (const s of SLOTS) out[s] = PARTS[gender][s][r(PARTS[gender][s].length)].id;
  return out;
}
