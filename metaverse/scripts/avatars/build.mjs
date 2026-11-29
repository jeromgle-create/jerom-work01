// Builds the avatar kits (public/models/avatars/{male,female}.glb) from Quaternius' CC0
// "Ultimate Modular Men / Women" packs (glTF): every character shares one skeleton per pack, so all
// their parts (head+hair, top, legs, feet) go into one file on one skin, named <Character>_<part>,
// with only the clips the app uses. See README.md next to this file.
//   node build.mjs <men glTF dir> <women glTF dir> <out dir>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { mergeDocuments, prune, dedup, meshopt, resample, getBounds, unpartition } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import path from "node:path";

const [menDir, womenDir, outDir] = process.argv.slice(2);
const CLIPS = ["Idle", "Walk", "Run", "Wave", "Interact"];
// characters used (the school has no kings, witches, soldiers or space suits)
const KITS = {
  male: { dir: menDir, base: "Casual_2", chars: ["Casual_2", "Casual_Hoodie", "Suit", "Farmer", "Worker", "Beach", "Punk", "Adventurer"] },
  female: { dir: womenDir, base: "Casual", chars: ["Casual", "Formal", "Suit", "Worker", "Adventurer", "Punk", "Soldier", "SciFi"] },
};
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });

/** head / top / legs / feet from a part's height range (metres, the packs are ~1.85 m tall). */
function partOf(min, max) {
  if (max - min < 0.1) return null; // small extras (holsters) are left out
  if (max < 0.6) return "feet";
  if (min > 1.35) return "head";
  if (min > 0.9) return "top";
  return "legs";
}

for (const [kit, spec] of Object.entries(KITS)) {
  const doc = await io.read(path.join(spec.dir, `${spec.base}.gltf`));
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const skin = root.listSkins()[0];
  const meshNodes = () => root.listNodes().filter((n) => n.getMesh() && n.getSkin());
  const name = (n, char) => {
    const b = getBounds(n);
    const p = partOf(b.min[1], b.max[1]);
    return p ? `${char}_${p}` : null;
  };
  for (const n of meshNodes()) {
    const nm = name(n, spec.base);
    if (nm) n.setName(nm);
    else n.dispose();
  }
  for (const char of spec.chars.filter((c) => c !== spec.base)) {
    const other = await io.read(path.join(spec.dir, `${char}.gltf`));
    for (const a of other.getRoot().listAnimations()) a.dispose(); // the base file's clips are shared
    const map = mergeDocuments(doc, other);
    const newScenes = other.getRoot().listScenes().map((s) => map.get(s));
    for (const s of newScenes) {
      // the merged character's mesh nodes move onto the base skeleton (same bones, same bind pose)
      s.traverse((n) => {
        if (!n.getMesh() || !n.getSkin()) return;
        const nm = name(n, char);
        if (!nm) return;
        n.setName(nm);
        n.setSkin(skin);
        const parent = n.getParentNode();
        parent?.removeChild(n);
        scene.addChild(n);
      });
      for (const c of s.listChildren()) c.dispose(); // its own armature copy
      s.dispose();
    }
    for (const k of map.keys()) if (k.propertyType === "Skin") map.get(k).dispose();
  }
  for (const a of root.listAnimations()) if (!CLIPS.includes(a.getName())) a.dispose();
  // drop what the merges left outside the scene (other armatures, their clips' data)
  const inScene = new Set();
  scene.traverse((n) => inScene.add(n));
  for (const n of root.listNodes()) if (!inScene.has(n)) n.dispose();
  // (no quantize: it would give every skinned mesh its own copy of the skin)
  await doc.transform(unpartition(), resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }), prune());
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  const out = path.join(outDir, `${kit}.glb`);
  await io.write(out, doc);
  // the merged files' clips leave accessors nothing uses, which only show up on a re-read
  const again = await io.read(out);
  for (const a of again.getRoot().listAccessors()) if (a.listParents().every((p) => p.propertyType === "Root")) a.dispose();
  await io.write(out, again);
  console.log(kit, meshNodes().map((n) => n.getName()).sort().join(" "), root.listAnimations().map((a) => a.getName()).join(","));
}
