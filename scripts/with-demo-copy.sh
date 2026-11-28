#!/usr/bin/env bash
#
# Runs the checks that sign in as sample accounts, against a THROWAWAY copy of the site.
#
#   npm run build
#   bash scripts/with-demo-copy.sh [--external]
#
# Demo mode is off in this project, so those checks cannot run against the site itself. This script
#   1. creates an empty throwaway database and sets it up from the migration files,
#   2. starts a second copy of the built site on port 3100 in demo mode, with a random sample password,
#   3. runs the checks against that copy,
#   4. stops the copy and deletes the throwaway database.
# Your own site, its settings and its database are not touched.
#
# --external also checks that the provider websites and videos respond.
# The browser checks need:  npm i --no-save playwright-core && npx playwright-core install chromium-headless-shell
# (or set PLAYWRIGHT_PATH to where playwright-core is installed).

set -uo pipefail
cd "$(dirname "$0")/.."

PORT="${PORT:-3100}"
BASE="http://localhost:$PORT"
LINK_ARGS="${1:-}"
MAIN_DB="$(grep -E '^DATABASE_URL=' .env 2>/dev/null | head -1 | cut -d= -f2-)"
[ -n "$MAIN_DB" ] || { echo "DATABASE_URL was not found in .env."; exit 2; }
[ -f .next/BUILD_ID ] || { echo "Build the site first:  npm run build"; exit 2; }
[ "$(curl -s -o /dev/null -m 3 -w '%{http_code}' "$BASE/api/health")" = "000" ] || { echo "Port $PORT is already in use. Set PORT to a free one."; exit 2; }

TEMP_NAME="nbf_checks_$$"
TEMP_DB="${MAIN_DB%/*}/$TEMP_NAME"
CONFIG="drizzle.checks.$$.json"
SAMPLE_PASSWORD="Check-$(node -e 'process.stdout.write(require("crypto").randomBytes(9).toString("hex"))')"
SERVER_PID=""

cleanup() {
  [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null
  # Belt and braces: stop anything else still running against the throwaway database.
  for dir in /proc/[0-9]*; do
    # Most processes belong to other users and cannot be read: that is expected, so stay quiet about it.
    if { tr '\0' '\n' < "$dir/environ"; } 2>/dev/null | grep -q "^DATABASE_URL=.*/$TEMP_NAME\$"; then kill "${dir#/proc/}" 2>/dev/null; fi
  done
  sleep 1
  psql "$MAIN_DB" -q -c "drop database if exists $TEMP_NAME with (force)" >/dev/null 2>&1
  rm -f "$CONFIG"
}
trap cleanup EXIT

psql "$MAIN_DB" -q -c "create database $TEMP_NAME" || { echo "Could not create the throwaway database."; exit 2; }
printf '{"dialect":"postgresql","schema":"./src/db/schema.ts","out":"./drizzle","dbCredentials":{"url":"%s"}}\n' "$TEMP_DB" > "$CONFIG"
npx drizzle-kit migrate --config="$CONFIG" > /tmp/nbf-checks-migrate.log 2>&1 || { echo "Setting up the throwaway database failed:"; tail -20 /tmp/nbf-checks-migrate.log; exit 2; }

DATABASE_URL="$TEMP_DB" SEED_DEMO=true DEMO_PASSWORD="$SAMPLE_PASSWORD" node node_modules/next/dist/bin/next start -p "$PORT" > /tmp/nbf-checks-server.log 2>&1 &
SERVER_PID=$!
for _ in $(seq 1 60); do
  [ "$(curl -s -o /dev/null -m 3 -w '%{http_code}' "$BASE/api/health")" = "200" ] && break
  sleep 0.5
done
if ! curl -s -m 20 "$BASE/login" | grep -q "Demo accounts"; then
  echo "The demo copy did not start in demo mode. Last lines of its log:"; tail -20 /tmp/nbf-checks-server.log; exit 2
fi
echo "Throwaway demo copy running at $BASE (database $TEMP_NAME). It is removed when this script ends."

status=0
run() {
  echo; echo "######## $1"; shift
  DATABASE_URL="$TEMP_DB" DEMO_PASSWORD="$SAMPLE_PASSWORD" "$@" || status=1
}
run "End to end: sign-in, membership, payments, volunteers, administration" python3 scripts/e2e-smoke.py "$BASE"
# shellcheck disable=SC2086
run "Links, redirects and caching, for every kind of user" python3 scripts/check-links.py "$BASE" $LINK_ARGS
run "Pictures on every public page" python3 scripts/check-images.py "$BASE"
if node -e 'require(process.env.PLAYWRIGHT_PATH || "playwright-core")' 2>/dev/null; then
  run "Real browser: navigation and network behaviour" node scripts/nav-network.js "$BASE"
else
  echo; echo "######## Real browser checks SKIPPED: playwright-core is not installed (see the top of this script)."; status=1
fi

echo
[ "$status" = "0" ] && echo "All check suites passed." || echo "Some checks failed or were skipped: see above."
exit "$status"
