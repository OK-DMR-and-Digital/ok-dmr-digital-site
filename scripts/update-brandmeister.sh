#!/usr/bin/env bash
# Refresh the Oklahoma repeater snapshot in src/data/brandmeister.json.
# Run: ./scripts/update-brandmeister.sh   (needs curl and jq)
set -euo pipefail

LAT_MIN="${OK_LAT_MIN:-33.6}"
LAT_MAX="${OK_LAT_MAX:-37.0}"
LNG_MIN="${OK_LNG_MIN:--103.0}"
LNG_MAX="${OK_LNG_MAX:--94.4}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$REPO_ROOT/src/data/brandmeister.json"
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
        status,
        lastSeen: .last_seen
      }
  ]
  | sort_by(.callsign)
  | { fetchedAt: (now | todate), count: length, repeaters: . }
' "$TMP" >"$OUT"

echo "Wrote $(jq -r '.count' "$OUT") Oklahoma repeaters:"
echo "  $OUT"
