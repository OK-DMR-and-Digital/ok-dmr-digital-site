import { DEFAULTS } from '../lib/discord-event.ts';
import { OKC_BOX } from '../lib/aredn.ts';
import { OK_BOX } from '../lib/brandmeister.ts';

type ConfigKey = 'DISCORD_INVITE_CODE' | 'DISCORD_EVENT_ID' | 'EVENT_TIMEZONE' | 'TURSO_URL' | 'TURSO_TOKEN'
  | 'OKC_LAT_MIN' | 'OKC_LAT_MAX' | 'OKC_LON_MIN' | 'OKC_LON_MAX'
  | 'OK_LAT_MIN' | 'OK_LAT_MAX' | 'OK_LNG_MIN' | 'OK_LNG_MAX';
export type ConfigValues = Partial<Record<ConfigKey, string>>;
export type ApiConfig = ReturnType<typeof readConfig>;

function boxFrom<T extends Record<string, number>>(values: ConfigValues, prefix: 'OK' | 'OKC', defaults: T): T {
  const box = Object.fromEntries(Object.entries(defaults).map(([key, fallback]) => {
    const name = `${prefix}_${key.replace(/(Min|Max)$/, '_$1').toUpperCase()}` as ConfigKey;
    const raw = values[name];
    const value = raw == null ? fallback : Number(raw);
    if (raw === '' || !Number.isFinite(value)) throw new Error(`Invalid ${name}`);
    return [key, value];
  }));
  const longitude = 'lonMin' in box ? 'lon' : 'lng';
  if (box.latMin < -90 || box.latMax > 90 || box.latMin > box.latMax ||
      box[`${longitude}Min`] < -180 || box[`${longitude}Max`] > 180 ||
      box[`${longitude}Min`] > box[`${longitude}Max`]) throw new Error(`Invalid ${prefix} bounds`);
  return box as T;
}

export function readConfig(values: ConfigValues = {}) {
  const event = {
    inviteCode: values.DISCORD_INVITE_CODE ?? DEFAULTS.inviteCode,
    eventId: values.DISCORD_EVENT_ID ?? DEFAULTS.eventId,
    timeZone: values.EVENT_TIMEZONE ?? DEFAULTS.timeZone,
  };
  new Intl.DateTimeFormat('en-US', { timeZone: event.timeZone });
  if (!event.inviteCode || !event.eventId) throw new Error('Discord configuration is empty');
  return {
    event,
    aredn: boxFrom(values, 'OKC', OKC_BOX),
    brandmeister: boxFrom(values, 'OK', OK_BOX),
    database: { TURSO_URL: values.TURSO_URL, TURSO_TOKEN: values.TURSO_TOKEN },
  };
}
