# Models

| File | What | Source | Notes |
|---|---|---|---|
| `avatars/male.glb`, `avatars/female.glb` | Avatar kits: the parts (head + hair, top, legs, feet) of 8 characters each, on one skeleton per kit, with `Idle`, `Walk`, `Run`, `Wave`, `Interact` clips | Quaternius "Ultimate Modular Men Pack" / "Ultimate Modular Women Pack" (2022), **CC0 1.0** | Built by `scripts/avatars/build.mjs` (see its README), meshopt-compressed. `src/Human.tsx` keeps one part per slot, recolours the top, draws eyes / mouth on the face. |
| `animals/*.glb` | Farm / deer-forest animals (deer, stag, alpaca, horse ×2, cow, donkey, fox, wolf, husky, shiba inu) with `Idle`, `Walk`, `Eating`, head-low idle clips | Quaternius "Ultimate Animated Animals" (2021), **CC0 1.0** | Built by `scripts/animals/build.mjs` (meshopt, ~230 KB each); used by `src/zoo/ModelAnimals.tsx`. |
| `museum/*.glb` | Museum artifacts | 국립중앙박물관 소장품 3D 데이터, 공공누리 제1유형 | See `scripts/museum3d/README.md`. |

The loaders register three's `MeshoptDecoder` (bundled, no CDN).
