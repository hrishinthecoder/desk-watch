#!/usr/bin/env bash
# Runs every test-copy check in TESTING.md order, each on a FRESH scratch test copy (port 47616), then stops it.
#   bash scripts/testing/run-all.sh <scratch folder> [check ...]   (screenshots go to <scratch folder>/shots-<check>)
# Without names it runs every check. Exit code 1 and a list at the end when something failed.
# From PowerShell: npm run checks   or   npm run checks -- hide focus
# One after another on purpose: the copies share the ports, and two cameras' worth of detection would skew the timings.
# Run from the project folder, after `npm run build`. Never uses the owner's real data (test-copy.sh refuses it).
set -u
ROOT="${1:-}"
test -n "$ROOT" || { echo "usage: run-all.sh <scratch folder>"; exit 1; }
mkdir -p "$ROOT" || exit 1
shift
[ $# -gt 0 ] || set -- power tabs todo board routines blocker focus day stats bangla extra debug-cam calib-sound sleepy-ui quiet ext-path b1 tick focus-alarm hide pretend i3 feedback gpu guard
FAILED=""
for c in "$@"; do
  if [ ! -f "scripts/testing/$c-check.mjs" ]; then echo "== $c: no such check"; FAILED="$FAILED $c"; continue; fi
  if [ "$c" = guard ]; then echo "== guard"; node scripts/testing/guard-check.mjs "$ROOT/guard" || FAILED="$FAILED guard"; continue; fi
  DIR="$ROOT/tc-$c"
  rm -rf "$DIR" "$DIR.log"
  bash scripts/testing/test-copy.sh start "$DIR" || { echo "== $c: test copy did not start"; FAILED="$FAILED $c"; continue; }
  [ "$c" = power ] || node scripts/testing/seed.mjs > /dev/null || echo "== $c: seed failed"
  sleep 3 # the page settles after seeding (bangla-check's first click once came too early)
  echo "== $c"
  timeout 900 node "scripts/testing/$c-check.mjs" "$ROOT/shots-$c" || FAILED="$FAILED $c"
  bash scripts/testing/test-copy.sh stop
done
if [ -n "$FAILED" ]; then echo "== FAILED:$FAILED"; exit 1; fi
echo "== every check passed"
