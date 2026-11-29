# Models

| File | What | Source | Notes |
|---|---|---|---|
| `avatars/male.glb`, `avatars/female.glb` | Avatar kits: the parts (head + hair, top, legs, feet) of 8 characters each, on one skeleton per kit, with `Idle`, `Walk`, `Run`, `Wave`, `Interact` clips | Quaternius "Ultimate Modular Men Pack" / "Ultimate Modular Women Pack" (2022), **CC0 1.0** | Built by `scripts/avatars/build.mjs` (see its README), meshopt-compressed. `src/Human.tsx` keeps one part per slot, recolours the top, draws eyes / mouth on the face. |
| `museum/*.glb` | Museum artifacts | 국립중앙박물관 소장품 3D 데이터, 공공누리 제1유형 | See `scripts/museum3d/README.md`. |

The loaders register three's `MeshoptDecoder` (bundled, no CDN).
