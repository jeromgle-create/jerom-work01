// Web GLBs for the farm / deer-forest animals from Quaternius' CC0 "Ultimate Animated Animals" pack
// (glTF folder): keep the clips the park uses, compress with meshopt, drop what nothing references.
//   node build.mjs <pack glTF dir> <out dir>
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { prune, dedup, meshopt, resample } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";
import path from "node:path";

const [src, out] = process.argv.slice(2);
const ANIMALS = ["Deer", "Stag", "Alpaca", "Horse", "Horse_White", "Cow", "Donkey", "Fox", "Wolf", "Husky", "ShibaInu"];
const CLIPS = ["Idle", "Walk", "Eating", "Idle_Headlow", "Idle_2_HeadLow"];
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
for (const name of ANIMALS) {
  const doc = await io.read(path.join(src, `${name}.gltf`));
  for (const a of doc.getRoot().listAnimations()) if (!CLIPS.includes(a.getName())) a.dispose();
  await doc.transform(resample(), dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }), prune());
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  const file = path.join(out, `${name.toLowerCase()}.glb`);
  await io.write(file, doc);
  // accessors left over from the dropped clips only show up on a re-read
  const again = await io.read(file);
  for (const a of again.getRoot().listAccessors()) if (a.listParents().every((p) => p.propertyType === "Root")) a.dispose();
  await io.write(file, again);
  console.log(name, again.getRoot().listAnimations().map((a) => a.getName()).join(","));
}
