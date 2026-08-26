// Fetches and shapes the club's Discord scheduled event.
// Used by both the Worker (/api/event) and scripts/update-discord-event.mjs,
// so the JSON shape is defined in exactly one place.

export const DEFAULTS = {
  inviteCode: 'm3XqXqBMRW',
  eventId: '1395879065944068217',
  timeZone: 'America/Chicago',
};

export const NO_EVENT = { hasEvent: false };

export function shapeEvent(event, guildId, timeZone) {
  const date = new Date(event.scheduled_start_time);
  const endDate = event.scheduled_end_time ? new Date(event.scheduled_end_time) : null;
  const fmt = (d, opts) => new Intl.DateTimeFormat('en-US', { ...opts, timeZone }).format(d);

  const rawLocation = event.entity_metadata?.location || '';
  const isUrl = /^https?:\/\//i.test(rawLocation.trim());

  const timeRange = endDate
    ? `${fmt(date, { hour: 'numeric', minute: '2-digit' })} – ${fmt(endDate, {
        hour: 'numeric',
        minute: '2-digit',
        timeZoneName: 'short',
      })}`
    : fmt(date, { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });

  return {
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
  };
}

// Returns { data, warning }. `data` is NO_EVENT when nothing is scheduled or
// the event is not in the SCHEDULED (status 1) state.
export async function fetchEvent(opts = {}) {
  // Drop undefined keys first: spreading them would clobber the defaults with
  // undefined whenever an env var is simply unset.
  const given = Object.fromEntries(Object.entries(opts).filter(([, v]) => v != null));
  const { inviteCode, eventId, timeZone } = { ...DEFAULTS, ...given };
  const url = `https://discord.com/api/v10/invites/${inviteCode}?with_expiration=true&guild_scheduled_event_id=${eventId}`;

  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Discord HTTP ${res.status}`);
  const body = await res.json();

  const event = body.guild_scheduled_event;
  const warning =
    body.expires_at != null
      ? `Invite ${inviteCode} expires at ${body.expires_at}. Make it permanent.`
      : null;

  if (!event || event.status !== 1) return { data: NO_EVENT, warning };
  return { data: shapeEvent(event, event.guild_id, timeZone), warning };
}
