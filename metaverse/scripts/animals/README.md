# Farm and deer-forest animals

`public/models/animals/*.glb`: Quaternius "Ultimate Animated Animals" pack (July 2021), **CC0 1.0** (public
domain, https://quaternius.com/packs/ultimateanimatedanimals.html). Only the clips the park uses are kept
(Idle, Walk, Eating, head-low idle), meshopt-compressed.

Rebuild from the pack's `glTF` folder (its Google Drive folder sometimes answers "Quota exceeded"; then
download it in a browser, signed in, or wait):

```bash
mkdir -p $WORK/tools && cd $WORK/tools && npm init -y >/dev/null && npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
cp <repo>/metaverse/scripts/animals/build.mjs . && node build.mjs <pack glTF dir> <repo>/metaverse/public/models/animals
```
