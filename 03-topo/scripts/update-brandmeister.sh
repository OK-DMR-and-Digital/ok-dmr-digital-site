#!/usr/bin/env bash
# Fetch every Brandmeister repeater in Oklahoma and write src/data/brandmeister.json.
# The table is rendered at build time, so this costs the visitor nothing.
#
#   ./scripts/update-brandmeister.sh
#
# No auth. https://api.brandmeister.network/v2/device/ is public and returns the
# whole world — ~33,000 repeaters, ~10 MB — which we filter down locally.
#
# FILTERING BY GEOGRAPHY, NOT BY DMR ID PREFIX. Oklahoma IDs start 3140, but that
# misses repeaters physically in Oklahoma whose ID was issued elsewhere (KP4DJT
# in Edmond carries a Puerto Rico prefix, for one). ID prefix finds ~90; the
# bounding box finds ~177.
set -euo pipefail

# Oklahoma bounding box, padded slightly past the state line.
LAT_MIN="${OK_LAT_MIN:-33.6}"
LAT_MAX="${OK_LAT_MAX:-37.0}"
LNG_MIN="${OK_LNG_MIN:--103.0}"
LNG_MAX="${OK_LNG_MAX:--94.4}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# Two outputs, same content:
#   src/data/  — imported at build time for the count and snapshot date
#   public/    — fetched by the browser when the section is expanded
OUT="$REPO_ROOT/src/data/brandmeister.json"
PUB="$REPO_ROOT/public/brandmeister.json"
TMP="$(mktemp)"
trap 'rm -f "$TMP"' EXIT

echo "Fetching Brandmeister device list…"
curl -sS --fail --max-time 120 "https://api.brandmeister.network/v2/device/" -o "$TMP"

TOTAL=$(jq 'length' "$TMP")
echo "Got $TOTAL repeaters worldwide."

jq --argjson latMin "$LAT_MIN" --argjson latMax "$LAT_MAX" \
   --argjson lngMin "$LNG_MIN" --argjson lngMax "$LNG_MAX" '
  [ .[]
    | select(.lat != null and .lng != null)
    | select(.lat >= $latMin and .lat <= $latMax)
    | select(.lng >= $lngMin and .lng <= $lngMax)
    | {
        id,
        callsign,
        tx,
        rx,
        colorcode,
        city,
        lat,
        lng,
        # Brandmeister reports 3 or 4 here. The mapping to online/offline is NOT
        # confirmed, so nothing renders it — kept only so it is available if the
        # meaning is ever pinned down.
        status,
        lastSeen: .last_seen
      }
  ]
  | sort_by(.callsign)
  | { fetchedAt: (now | todate), count: length, repeaters: . }
' "$TMP" >"$OUT"

cp "$OUT" "$PUB"

echo "Wrote $(jq -r '.count' "$OUT") Oklahoma repeaters:"
echo "  $OUT"
echo "  $PUB"
