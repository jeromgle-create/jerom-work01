# Avatar kits

`public/models/avatars/male.glb` and `female.glb` hold every avatar part (head + hair, top, legs, feet)
of the characters used, on one skeleton per kit, plus the Idle / Walk / Run / Wave / Interact clips.

Source: Quaternius "Ultimate Modular Men Pack" and "Ultimate Modular Women Pack" (February 2022),
**CC0 1.0** (public domain; https://quaternius.com). Characters that don't fit a school (king, witch,
soldiers, space suits, the horse head) are left out; see `KITS` in `build.mjs`.

Rebuild (the packs' `Individual Characters/glTF` folders, downloaded from the pack pages):

```bash
mkdir -p $WORK/tools && cd $WORK/tools && npm init -y >/dev/null && npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
cp <repo>/metaverse/scripts/avatars/build.mjs . && node build.mjs <men glTF dir> <women glTF dir> <repo>/metaverse/public/models/avatars
```
