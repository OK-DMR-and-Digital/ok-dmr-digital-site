#!/usr/bin/env bash
# Fetch the club's recurring Discord event and write it to src/data/event.json.
# EventDialog.astro reads that JSON *at build time*, so the banner costs zero client JS.
#
# Run it in CI on a schedule (see .github/workflows/update-discord-event.yml) and commit
# the result — the site is static, so the JSON only refreshes when the site rebuilds.
#
#   ./scripts/update-discord-event.sh
#
# NO BOT AND NO TOKEN NEEDED. Discord's invite endpoint will return a scheduled
# event unauthenticated if you ask for it by ID alongside a valid invite code:
#
#   GET /api/v10/invites/{code}?guild_scheduled_event_id={id}
#
# The trade-off versus a bot: this pins ONE event by ID rather than listing the
# guild and picking whichever is soonest. That is fine for a standing monthly
# meeting — Discord resolves a recurrence rule to its next occurrence on its own,
# so one recurring event feeds the site forever. But a one-off extra event will
# NOT appear here. If that matters, go back to a bot token and the
# /guilds/{id}/scheduled-events endpoint, which lists everything.
set -euo pipefail

INVITE_CODE="${DISCORD_INVITE_CODE:-m3XqXqBMRW}"
EVENT_ID="${DISCORD_EVENT_ID:-1395879065944068217}"
TZ_NAME="${EVENT_TIMEZONE:-America/Chicago}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="$REPO_ROOT/src/data/event.json"

RESPONSE=$(curl -sS --fail \
  "https://discord.com/api/v10/invites/${INVITE_CODE}?with_expiration=true&guild_scheduled_event_id=${EVENT_ID}")

EVENT=$(echo "$RESPONSE" | jq '.guild_scheduled_event // empty')

# status 1 = SCHEDULED (2 = active, 3 = completed, 4 = cancelled)
if [ -z "$EVENT" ] || [ "$(echo "$EVENT" | jq -r '.status')" != "1" ]; then
  echo "No upcoming event found (invite may have been revoked, or the event cancelled)."
  printf '{\n  "hasEvent": false\n}\n' >"$OUT"
  exit 0
fi

# Warn loudly if the invite is not permanent — a dead invite silently empties
# this section and takes the site's only join link with it.
EXPIRES=$(echo "$RESPONSE" | jq -r '.expires_at // "null"')
if [ "$EXPIRES" != "null" ]; then
  echo "WARNING: invite ${INVITE_CODE} expires at ${EXPIRES}. Make it permanent." >&2
fi

GUILD_ID=$(echo "$EVENT" | jq -r '.guild_id')

node - "$EVENT" "$GUILD_ID" "$TZ_NAME" <<'NODE' >"$OUT"
const [, , raw, guildId, timeZone] = process.argv;
const event = JSON.parse(raw);
const date = new Date(event.scheduled_start_time);
const endDate = event.scheduled_end_time ? new Date(event.scheduled_end_time) : null;

const fmt = (d, opts) => new Intl.DateTimeFormat('en-US', { ...opts, timeZone }).format(d);

/* Discord's "location" is free text, and clubs routinely put a URL in it rather
 * than a street address. Split the two so the component can show the venue from
 * site.ts and hang the link off it, instead of printing a naked URL. */
const rawLocation = event.entity_metadata?.location || '';
const isUrl = /^https?:\/\//i.test(rawLocation.trim());

const timeRange = endDate
  ? `${fmt(date, { hour: 'numeric', minute: '2-digit' })} – ${fmt(endDate, {
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    })}`
  : fmt(date, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

process.stdout.write(
  JSON.stringify(
    {
      hasEvent: true,
      id: event.id,
      guildId,
      name: event.name,
      description: event.description || '',
      location: isUrl ? '' : rawLocation,
      locationUrl: isUrl ? rawLocation.trim() : '',
      startsAtIso: event.scheduled_start_time,
      endsAtIso: event.scheduled_end_time || '',
      startsAtDisplay: fmt(date, {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      }),
      startsAtShort: fmt(date, { month: 'numeric', day: 'numeric' }),
      startsAtDay: fmt(date, { weekday: 'short' }),
      startsAtTime: fmt(date, { hour: 'numeric', minute: '2-digit' }),
      timeRange,
      recurs: Boolean(event.recurrence_rule),
      link: `https://discord.com/events/${guildId}/${event.id}`,
    },
    null,
    2
  ) + '\n'
);
NODE

echo "Updated $OUT"
