// Which e2e sections to run for what changed (vs origin/master, plus uncommitted edits).
// Prints section names separated by spaces; "all" when a change can affect everything.
//   node tests/changed.mjs            (used by: bash tests/run-all.sh --changed)
import { execSync } from "node:child_process";

const ALL = "sync stairs rides click pan zoom map voice cafe viewpad loops joystick museum toon".split(" ");
// first match wins; paths are relative to metaverse/
const RULES = [
  [/^src\/(Human|toon|hands|JoinPreview)\.tsx?$|^shared\/outfits\.js$|^public\/models\/avatars\//, ["toon", "cafe"]],
  [/^src\/museum\/|^public\/models\/museum\//, ["museum"]],
  [/^src\/Minimap\.tsx$/, ["map"]],
  [/^src\/(Cafe|cafeNpcs|ParkDogs)\.tsx?$/, ["cafe"]],
  [/^src\/voice\.ts$/, ["voice"]],
  [/^src\/(Chat|chatState)\.tsx?$/, ["sync"]],
  [/^src\/ViewPad\.tsx$/, ["viewpad"]],
  [/^src\/Joystick\.tsx$/, ["joystick"]],
  [/^src\/pathfind\.ts$/, ["click"]],
  [/^src\/Park\.tsx$/, ["rides", "loops", "museum"]],
  [/^src\/zoo\/|^public\/models\/animals\//, ["loops"]], // zoo animals: scenery only (the park must still load and run)
  [/^src\/(School|Interior|roomPlates)\.tsx?$/, ["stairs", "map", "museum"]],
  [/^src\/(World|net|quality)\.tsx?$/, ["sync", "click", "pan", "zoom", "viewpad", "joystick", "rides"]],
  [/^src\/App\.tsx$|^src\/styles\.css$/, ["sync", "map", "toon", "cafe", "museum"]],
  [/^public\/signs\//, ["stairs"]],
  [/^tests\/e2e\.mjs$|^tests\/lib\.mjs$/, ALL],
  [/^(tests\/(sim|speed|bots|live|changed)\.mjs|tests\/run-all\.sh|README\.md|scripts\/)/, []], // checked by sim / speed / bots, or not app code
];
const sh = (c) => { try { return execSync(c, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); } catch { return ""; } };
const files = new Set(
  [sh("git diff --name-only --relative origin/master -- ."), sh("git diff --name-only --relative -- ."), sh("git ls-files --others --exclude-standard -- .")]
    .join("\n").split("\n").map((f) => f.trim()).filter(Boolean),
);
const out = new Set();
for (const f of files) {
  const rule = RULES.find(([re]) => re.test(f));
  for (const s of rule ? rule[1] : ALL) out.add(s); // unknown app file (layout, server, ...): everything
}
console.log(out.size === ALL.length ? ALL.join(" ") : ALL.filter((s) => out.has(s)).join(" "));
