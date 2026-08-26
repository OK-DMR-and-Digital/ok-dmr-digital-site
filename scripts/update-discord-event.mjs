#!/usr/bin/env node
// Refreshes the committed fallback snapshot in src/data/event.json.
// Run: node scripts/update-discord-event.mjs
// The live banner comes from the Worker's /api/event; this is what renders
// server-side and what shows if that endpoint or Discord is unreachable.

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { fetchEvent } from '../src/lib/discord-event.mjs';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'event.json');

// Runs as `prebuild`, so it must never fail a deploy. If Discord is unreachable
// the committed snapshot stays as it is and the build carries on with that.
try {
  const { data, warning } = await fetchEvent({
    inviteCode: process.env.DISCORD_INVITE_CODE,
    eventId: process.env.DISCORD_EVENT_ID,
    timeZone: process.env.EVENT_TIMEZONE,
  });

  if (warning) console.warn(`WARNING: ${warning}`);
  if (!data.hasEvent) console.log('No upcoming event found.');

  writeFileSync(OUT, JSON.stringify(data, null, 2) + '\n');
  console.log(`Updated ${OUT}`);
} catch (err) {
  console.warn(`Could not refresh the event (${err.message}). Keeping the committed snapshot.`);
}
