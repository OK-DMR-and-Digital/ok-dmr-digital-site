// Fetches and shapes the club's Discord scheduled event.
// Used by both the Worker (/api/event) and scripts/update-discord-event.ts,
// so the JSON shape is defined in exactly one place.

import { fetchJson } from './http.ts';
import { isRecord, text } from './validation.ts';

export const DEFAULTS = {
  inviteCode: 'm3XqXqBMRW',
  eventId: '1395879065944068217',
  timeZone: 'America/Chicago',
};

export const NO_EVENT = { hasEvent: false } as const;
export type EventOptions = Partial<typeof DEFAULTS>;
export type ScheduledEvent = ReturnType<typeof shapeEvent>;
export type EventData = ScheduledEvent | typeof NO_EVENT;

// The snapshot renders until the scheduled refresh replaces it, so a meetup that
// has already happened would otherwise ship a past date in the page HTML. An
// unparseable date is never treated as passed: that would hide a real event.
export function hasPassed(event: { startsAtIso?: string; endsAtIso?: string }, now = Date.now()) {
  const ends = Date.parse(event.endsAtIso || event.startsAtIso || '');
  return Number.isFinite(ends) && ends < now;
}

// The club does not own the Discord server, and its recurring event keeps a fixed
// UTC time, so the hour drifts across daylight-saving changes. Only the day comes
// from Discord; the meeting always runs at these local hours (see site.meeting).
export const MEETING_HOURS = { start: { hour: 14, minute: 0 }, end: { hour: 16, minute: 0 } };

function wallClockToUtc(ymd: { year: number; month: number; day: number }, time: { hour: number; minute: number }, timeZone: string) {
  const naive = Date.UTC(ymd.year, ymd.month - 1, ymd.day, time.hour, time.minute);
  const offsetAt = (ms: number) => {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', {
        timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
      }).formatToParts(ms).map((p) => [p.type, Number(p.value)]),
    );
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - ms;
  };
  // A second pass settles the offset when the first guess lands across a DST change.
  const first = naive - offsetAt(naive);
  return new Date(naive - offsetAt(first));
}

function localDay(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: 'numeric', day: 'numeric' })
      .formatToParts(date).map((p) => [p.type, Number(p.value)]),
  );
  return { year: parts.year, month: parts.month, day: parts.day };
}

export function shapeEvent(event: Record<string, unknown>, guildId: string, timeZone: string) {
  const day = localDay(new Date(text(event.scheduled_start_time)), timeZone);
  const date = wallClockToUtc(day, MEETING_HOURS.start, timeZone);
  const endDate = wallClockToUtc(day, MEETING_HOURS.end, timeZone);
  const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { ...opts, timeZone }).format(d);

  const rawLocation = isRecord(event.entity_metadata) ? text(event.entity_metadata.location) : '';
  const isUrl = /^https?:\/\//i.test(rawLocation.trim());

  const timeRange = `${fmt(date, { hour: 'numeric', minute: '2-digit' })} – ${fmt(endDate, {
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  })}`;

  return {
    hasEvent: true as const,
    id: text(event.id),
    guildId,
    name: text(event.name),
    description: text(event.description),
    location: isUrl ? '' : rawLocation,
    locationUrl: isUrl ? rawLocation.trim() : '',
    startsAtIso: date.toISOString(),
    endsAtIso: endDate.toISOString(),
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
  };
}

// Returns { data, warning }. `data` is NO_EVENT when nothing is scheduled or
// the event is not in the SCHEDULED (status 1) state.
export async function fetchEvent(opts: EventOptions = {}): Promise<{ data: EventData; warning: string | null }> {
  // Drop undefined keys first: spreading them would clobber the defaults with
  // undefined whenever an env var is simply unset.
  const given = Object.fromEntries(Object.entries(opts).filter(([, v]) => v != null));
  const { inviteCode, eventId, timeZone } = { ...DEFAULTS, ...given };
  const url = `https://discord.com/api/v10/invites/${inviteCode}?with_expiration=true&guild_scheduled_event_id=${eventId}`;

  const body = await fetchJson(url, { headers: { Accept: 'application/json' } });
  if (!isRecord(body) || typeof body.code !== 'string') {
    throw new Error('Invalid Discord invite response');
  }

  const event = body.guild_scheduled_event;
  const warning =
    body.expires_at != null
      ? `Invite ${inviteCode} expires at ${body.expires_at}. Make it permanent.`
      : null;

  if (event == null) return { data: NO_EVENT, warning };
  if (!isRecord(event) || typeof event.status !== 'number') throw new Error('Invalid Discord event');
  if (event.status !== 1) return { data: NO_EVENT, warning };
  if (typeof event.id !== 'string' || typeof event.name !== 'string' ||
      typeof event.guild_id !== 'string' || typeof event.scheduled_start_time !== 'string' ||
      !Number.isFinite(Date.parse(event.scheduled_start_time))) {
    throw new Error('Invalid Discord event');
  }
  return { data: shapeEvent(event, event.guild_id, timeZone), warning };
}
