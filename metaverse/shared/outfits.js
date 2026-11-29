// Clothes a visitor picks when joining (shared by the client and the server, which validates them).
// "auto" is resolved by the server, so everyone sees the same clothes.
export const TOPS = [
  { id: "tee", name: "티셔츠", icon: "👕" },
  { id: "hoodie", name: "후드티", icon: "🧥" },
  { id: "uniform", name: "교복", icon: "👔" },
  { id: "dress", name: "원피스", icon: "👗" },
  { id: "overalls", name: "멜빵바지", icon: "👖" },
  { id: "raincoat", name: "우비", icon: "☔" },
  { id: "suit", name: "정장", icon: "🤵" },
  { id: "gown", name: "롱드레스", icon: "💃" },
  { id: "hanbok", name: "한복", icon: "🎎" },
];
export const HATS = [
  { id: "none", name: "없음", icon: "🙂" },
  { id: "straw", name: "밀짚모자", icon: "👒" },
  { id: "beret", name: "베레모", icon: "🎨" },
  { id: "cap", name: "야구모자", icon: "🧢" },
  { id: "beanie", name: "털모자", icon: "🧶" },
];
export const HAIRS = [
  { id: "short", name: "짧은머리", icon: "💇" },
  { id: "buzz", name: "스포츠", icon: "🧑" },
  { id: "bob", name: "단발", icon: "👩" },
  { id: "long", name: "긴머리", icon: "👱‍♀️" },
  { id: "ponytail", name: "포니테일", icon: "🎀" },
  { id: "twin", name: "양갈래", icon: "👧" },
  { id: "bun", name: "올림머리", icon: "🍡" },
  { id: "curly", name: "곱슬", icon: "🌀" },
];
const pick = (list) => list[Math.floor(Math.random() * list.length)].id;
/** A valid outfit from what the client sent ("auto" or anything unknown → a random one). */
export function cleanOutfit(o) {
  const top = TOPS.some((t) => t.id === o?.top) ? o.top : pick(TOPS);
  const hat = HATS.some((h) => h.id === o?.hat) ? o.hat : pick(HATS);
  const hair = HAIRS.some((h) => h.id === o?.hair) ? o.hair : pick(HAIRS);
  return { top, hat, hair };
}
