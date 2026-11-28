// build.mjs <raw.glb> <texture.jpg> <out.glb> <heightMetres|0> [texSize] [ratio] [up=z|y]
// Geometry from obj2gltf (its texture is dropped: the 8k JPEG is too big for it), texture added here,
// mesh simplified, oriented Y-up, scaled to the real height, feet on y = 0, centred, meshopt-compressed.
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { weld, simplify, quantize, meshopt, dedup, prune, getBounds, transformMesh, compactPrimitive } from "@gltf-transform/functions";
import { MeshoptSimplifier, MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";
import { readFileSync } from "node:fs";

const [raw, tex, out, hArg, texArg = "2048", ratioArg = "0.08", up = "z", errArg = "0.0005"] = process.argv.slice(2);
await MeshoptSimplifier.ready;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ "meshopt.encoder": MeshoptEncoder });
const doc = await io.read(raw);
const root = doc.getRoot();
const scene = root.listScenes()[0];
// texture: resized to texSize, WebP
sharp.cache(false);
const size = Number(texArg);
const webp = await sharp(readFileSync(tex), { limitInputPixels: false }).resize(size, size, { fit: "fill" }).webp({ quality: 82 }).toBuffer();
doc.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === "EXT_texture_webp")).setRequired(true);
const t = doc.createTexture("albedo").setImage(new Uint8Array(webp)).setMimeType("image/webp");
for (const m of root.listMaterials()) m.setBaseColorTexture(t).setBaseColorFactor([1, 1, 1, 1]).setMetallicFactor(0).setRoughnessFactor(0.75);
await doc.transform(weld());
// ratio < 1: fraction to keep; ratio > 1: triangle budget (e.g. 50000)
const tris0 = root.listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((c, p) => c + (p.getIndices()?.getCount() ?? 0) / 3, 0), 0);
const r = Number(ratioArg) > 1 ? Math.min(1, Number(ratioArg) / tris0) : Number(ratioArg);
if (r < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: r, error: Number(errArg) }));
// Scans whose triangles share no vertices (UV seams everywhere) barely simplify: cluster them instead.
const budget = Number(ratioArg) > 1 ? Number(ratioArg) : Infinity;
for (const mesh of root.listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const idx = prim.getIndices();
    if (process.env.NOSLOPPY || !idx || idx.getCount() / 3 <= budget * 1.3) continue;
    const pos = prim.getAttribute("POSITION").getArray();
    const src = new Uint32Array(idx.getArray());
    const [out] = MeshoptSimplifier.simplifySloppy(src, new Float32Array(pos), 3, null, Math.floor(budget) * 3, 0.01);
    idx.setArray(new Uint32Array(out));
    compactPrimitive(prim);
  }
// orient (scans are Z-up) and scale to the real height
const rot = up === "z" ? [-Math.SQRT1_2, 0, 0, Math.SQRT1_2] : [0, 0, 0, 1];
const m4 = (q) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1]; };
for (const mesh of root.listMeshes()) transformMesh(mesh, m4(rot));
let b = getBounds(scene);
const h0 = b.max[1] - b.min[1];
const s = Number(hArg) > 0 ? Number(hArg) / h0 : 0.001; // scans are in millimetres
const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
const M = [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, -cx * s, -b.min[1] * s, -cz * s, 1];
for (const mesh of root.listMeshes()) transformMesh(mesh, M);
for (const n of root.listNodes()) n.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
await doc.transform(dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(out, doc);
b = getBounds(scene);
const tris = root.listMeshes().reduce((a, m) => a + m.listPrimitives().reduce((c, p) => c + p.getIndices().getCount() / 3, 0), 0);
console.log(JSON.stringify({ out, rawHeight: +h0.toFixed(2), scale: +s.toFixed(5), size: b.max.map((v, i) => +(v - b.min[i]).toFixed(3)), tris }));
