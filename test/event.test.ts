import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fetchEvent, hasPassed, NO_EVENT } from '../src/lib/discord-event.ts';

const START = '2026-10-17T19:00:00+00:00';
const END = '2026-10-17T21:00:00+00:00';
const BEFORE = Date.parse('2026-10-17T12:00:00Z');
const AFTER = Date.parse('2026-10-18T13:17:00Z');

test('a meetup counts as passed only once it has ended', () => {
  assert.equal(hasPassed({ startsAtIso: START, endsAtIso: END }, BEFORE), false);
  assert.equal(hasPassed({ startsAtIso: START, endsAtIso: END }, AFTER), true);
  // Without an end time the start decides.
  assert.equal(hasPassed({ startsAtIso: START }, AFTER), true);
  assert.equal(hasPassed({ startsAtIso: START }, BEFORE), false);
  // A missing or unreadable date must never hide a real event.
  assert.equal(hasPassed({}, AFTER), false);
  assert.equal(hasPassed({ startsAtIso: 'not a date' }, AFTER), false);
});

test('a scheduled event is shaped for display, other states are nothing scheduled', async (t) => {
  const event = {
    id: '1395879065944068217',
    guild_id: '1386106599755743262',
    status: 1,
    name: 'Monthly Meeting',
    description: 'Hosted at Wilshire',
    scheduled_start_time: START,
    scheduled_end_time: END,
    entity_metadata: { location: 'https://www.wilshiregun.com/' },
    recurrence_rule: { frequency: 1 },
  };
  const invite = (scheduled: unknown, expires: string | null = null) => async () =>
    Response.json({ code: 'm3XqXqBMRW', expires_at: expires, guild_scheduled_event: scheduled });

  const fetch = t.mock.method(globalThis, 'fetch', invite(event));
  const { data, warning } = await fetchEvent({ timeZone: 'America/Chicago' });
  assert.equal(warning, null);
  assert.ok(data.hasEvent);
  assert.equal(data.startsAtShort, '10/17');
  assert.equal(data.startsAtDay, 'Sat');
  assert.equal(data.timeRange, '2:00 PM – 4:00 PM CDT');
  // A URL location becomes a link, never display text.
  assert.equal(data.locationUrl, 'https://www.wilshiregun.com/');
  assert.equal(data.location, '');
  assert.equal(data.recurs, true);
  assert.equal(data.link, 'https://discord.com/events/1386106599755743262/1395879065944068217');
  assert.equal(hasPassed(data, BEFORE), false);

  // Completed, cancelled or absent: the page falls back to the standing meeting.
  fetch.mock.mockImplementation(invite({ ...event, status: 3 }));
  assert.deepEqual((await fetchEvent()).data, NO_EVENT);
  fetch.mock.mockImplementation(invite(null));
  assert.deepEqual((await fetchEvent()).data, NO_EVENT);

  // An expiring invite still returns the event, with a warning for the operator.
  fetch.mock.mockImplementation(invite(event, '2026-12-01T00:00:00+00:00'));
  const expiring = await fetchEvent();
  assert.ok(expiring.data.hasEvent);
  assert.match(expiring.warning ?? '', /expires at 2026-12-01/);
});
