#!/usr/bin/env bash
# convert.sh <fileId> <outName> <heightMetres|0>  — museum zip (OBJ + 8k JPEG) -> web GLB in out/
set -euo pipefail
M=${MUSEUM_WORK:?set MUSEUM_WORK to a work folder (tools installed there, see README)}
ID=$1; NAME=$2; H=$3; UP=${4:-z}; ERR=${5:-0.0005}
D=$M/dl/$ID; mkdir -p $D $M/out
python3 -I -c "import zipfile,sys; zipfile.ZipFile(sys.argv[1]).testzip()" $D/file.bin 2>/dev/null || curl -sS --retry 4 --retry-all-errors --max-time 900 -o $D/file.bin "https://www.museum.go.kr/afile/fileDownloadById/$ID"
python3 -I - "$D" <<'PY'
import sys, zipfile, os, re
import io
d=sys.argv[1]; z=zipfile.ZipFile(os.path.join(d,"file.bin")); o=os.path.join(d,"obj"); os.makedirs(o,exist_ok=True)
objs=[n for n in z.namelist() if n.lower().endswith(".obj")]
if not objs:  # some archives keep the OBJ set in a zip inside the OBJ folder
    inner=[n for n in z.namelist() if n.lower().endswith(".zip") and "obj" in n.lower()] or [n for n in z.namelist() if n.lower().endswith(".zip")]
    z=zipfile.ZipFile(io.BytesIO(z.read(inner[0])))
    objs=[n for n in z.namelist() if n.lower().endswith(".obj")]
base=os.path.dirname(objs[0])
for n in z.namelist():
    b=os.path.basename(n)
    if os.path.dirname(n)==base and b.lower().endswith((".obj",".mtl",".jpg",".jpeg",".png")) and "_nor" not in b.lower():
        open(os.path.join(o,b),"wb").write(z.read(n))
for b in os.listdir(o):
    if b.lower().endswith(".mtl"):
        p=os.path.join(o,b); s=open(p,encoding="utf-8",errors="replace").read().replace("\r","")
        s=re.sub(r"(?m)^(map_Kd)\s+.*[/\\]([^/\\]+)$", r"\1 \2", s)
        s=re.sub(r"(?m)^(norm|bump|map_Bump)\s+.*$", "", s)
        open(p,"w",encoding="utf-8").write(s)
print(sorted(os.listdir(o)))
PY
OBJ=$(ls $D/obj/*.obj | head -1)
TEX=$( (ls $D/obj/*.jpg $D/obj/*.png 2>/dev/null || true) | head -1)
cd $M/tools
npx obj2gltf -i "$OBJ" -o $D/raw.glb --binary >/dev/null 2>&1
node build.mjs $D/raw.glb "$TEX" $M/out/$NAME.glb $H 2048 50000 $UP $ERR 2>&1 | grep '^{'
ls -la $M/out/$NAME.glb | awk '{print $5, $9}'
rm -rf $D/obj $D/raw.glb $D/file.bin
