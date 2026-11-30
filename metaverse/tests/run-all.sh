#!/usr/bin/env bash
# Build the test build, start local servers, run every test suite, stop the servers.
#   bash tests/run-all.sh                 # everything (browser tests in parallel groups)
#   bash tests/run-all.sh stairs rides    # sim + speed + bots + only these e2e sections
#   bash tests/run-all.sh --changed       # only the e2e sections what changed can affect (vs origin/master)
# Speed-ups (see README "테스트"): browser pages open with ?lowgfx=1 (no shadows, 1x pixels; software
# rendering is the slow part), the e2e sections run in MV_JOBS parallel groups (default 3), each against
# its own server so players don't meet, and the build is skipped when nothing it uses changed.
#   MV_JOBS=1 (one after another)  MV_LOWGFX=0 (full graphics)  MV_REBUILD=1 (always build)
# The test build enables the teleport hook (VITE_MV_DEBUG=1); the live site has none, so against
# production only `tests/live.mjs` runs: MV_URL=https://jerom-world.onrender.com node tests/live.mjs
set -u
cd "$(dirname "$0")/.."
t0=$(date +%s)
JOBS=${MV_JOBS:-3}
ALL="sync stairs rides click pan zoom map voice cafe viewpad loops joystick museum toon"
# measured seconds per section (3 groups in parallel, low graphics), to balance the groups
declare -A COST=([sync]=246 [stairs]=176 [rides]=157 [click]=113 [pan]=75 [zoom]=0 [map]=113 [voice]=262 [cafe]=232 [viewpad]=102 [loops]=118 [joystick]=45 [museum]=135 [toon]=158)

if [ "${1:-}" = "--changed" ]; then
  SECTIONS=$(node tests/changed.mjs)
  echo "changed → e2e sections: ${SECTIONS:-(none)}"
elif [ $# -gt 0 ]; then
  SECTIONS="$*"
else
  SECTIONS="$ALL"
fi

# "pan" and "zoom" are one section in e2e.mjs: keep one name so it runs once
case " $SECTIONS " in *" pan "*) SECTIONS=$(echo " $SECTIONS " | sed 's/ zoom / /');; esac
SECTIONS=$(echo $SECTIONS)

# ---- build (skipped when the inputs and flags are the same as the last test build)
HASH=$( { echo "VITE_MV_DEBUG=1"; find src shared public index.html vite.config.ts tsconfig*.json package-lock.json -type f -print0 2>/dev/null | sort -z | xargs -0 sha1sum; } | sha1sum | cut -c1-40)
if [ "${MV_REBUILD:-0}" != "1" ] && [ -f dist/.test-build ] && [ "$(cat dist/.test-build)" = "$HASH" ]; then
  echo "== build: unchanged, reusing dist/"
else
  VITE_MV_DEBUG=1 npm run build >/dev/null || { echo "build failed"; exit 1; }
  echo "$HASH" > dist/.test-build
  echo "== build: $(( $(date +%s) - t0 )) s"
fi

# ---- servers: 4100 for bots and the first group, then 4103.. (4102 belongs to speed.mjs)
PIDS=()
trap 'kill ${PIDS[@]} 2>/dev/null' EXIT
port_of() { [ "$1" -eq 0 ] && echo 4100 || echo $((4102 + $1)); }
for ((g = 0; g < JOBS; g++)); do
  MV_ALLOW_TELEPORT=1 NODE_ENV=production PORT=$(port_of $g) node server/index.js >/tmp/mv-test-server-$g.log 2>&1 &
  PIDS+=($!)
done
sleep 1
status=0
LOG=$(mktemp -d)

# ---- sim, speed, bots side by side (light), then the browser groups
T=() # wait only for these (a plain `wait` would also wait for the servers)
( node tests/sim.mjs >"$LOG/sim" 2>&1; echo $? >"$LOG/sim.rc" ) & T+=($!)
( node tests/speed.mjs >"$LOG/speed" 2>&1; echo $? >"$LOG/speed.rc" ) & T+=($!)
( MV_URL=http://localhost:4100 node tests/bots.mjs >"$LOG/bots" 2>&1; echo $? >"$LOG/bots.rc" ) & T+=($!)
wait "${T[@]}"
for t in sim speed bots; do
  case $t in sim) echo "== sim (collisions, reachability, paths)";; speed) echo "== speed (no teleporting)";; bots) echo "== bots (chat rules, rides)";; esac
  cat "$LOG/$t"; [ "$(cat "$LOG/$t.rc")" = "0" ] || status=1
done
echo "== sim + speed + bots: $(( $(date +%s) - t0 )) s so far"

if [ -n "$SECTIONS" ]; then
  # longest first into the least loaded group
  declare -a LOAD GROUP
  for ((g = 0; g < JOBS; g++)); do LOAD[$g]=0; GROUP[$g]=""; done
  for s in $(for s in $SECTIONS; do echo "${COST[$s]:-60} $s"; done | sort -rn | cut -d' ' -f2); do
    best=0
    for ((g = 1; g < JOBS; g++)); do [ "${LOAD[$g]}" -lt "${LOAD[$best]}" ] && best=$g; done
    GROUP[$best]="${GROUP[$best]} $s"
    LOAD[$best]=$(( LOAD[$best] + ${COST[$s]:-60} ))
  done
  E=()
  echo "== e2e (browser) in $JOBS group(s):"
  for ((g = 0; g < JOBS; g++)); do
    [ -z "${GROUP[$g]}" ] && continue
    echo "   group $((g + 1)) (:$(port_of $g)):${GROUP[$g]}"
    # groups start 15 s apart: three browsers building the world at once starve each other
    ( sleep $((g * 15)); MV_URL=http://localhost:$(port_of $g) node tests/e2e.mjs ${GROUP[$g]} >"$LOG/e2e-$g" 2>&1; echo $? >"$LOG/e2e-$g.rc" ) &
    E+=($!)
  done
  wait "${E[@]}"
  passed=0; total=0
  for ((g = 0; g < JOBS; g++)); do
    [ -z "${GROUP[$g]}" ] && continue
    echo; echo "---- group $((g + 1)):${GROUP[$g]}"
    cat "$LOG/e2e-$g"
    [ "$(cat "$LOG/e2e-$g.rc")" = "0" ] || status=1
    line=$(grep -E '^[0-9]+/[0-9]+ checks passed' "$LOG/e2e-$g" | tail -1)
    if [ -n "$line" ]; then p=${line%%/*}; rest=${line#*/}; passed=$((passed + p)); total=$((total + ${rest%% *})); else status=1; echo "   (group $((g + 1)) stopped before its summary)"; fi
  done
  echo
  echo "e2e all groups: $passed/$total checks passed"
fi
echo "== total: $(( $(date +%s) - t0 )) s"
rm -rf "$LOG"
exit $status
