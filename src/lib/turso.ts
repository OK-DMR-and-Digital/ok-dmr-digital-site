// Minimal Turso client over the libSQL HTTP pipeline API.
//
// Hand-rolled rather than @libsql/client because the Worker runtime only needs
// fetch, and the ESP32 poller speaks this same wire format -- one encoding to
// understand instead of two. Read-only by design: the site never writes, so
// TURSO_TOKEN should be a read-only token (turso db tokens create --read-only).

// Pipeline args are typed, and integers travel as STRINGS so 64-bit values
// survive JSON. Floats travel as bare numbers.
import { fetchJson } from './http.ts';
import type { Timing } from './http.ts';
import { isRecord } from './validation.ts';

export type DatabaseConfig = { TURSO_URL?: string; TURSO_TOKEN?: string; timing?: Timing };
export type SqlValue = string | number | null;
export type SqlArg = SqlValue | bigint | undefined;

export function encodeArg(v: SqlArg) {
  if (v === null || v === undefined) return { type: 'null' };
  if (typeof v === 'string') return { type: 'text', value: v };
  if (typeof v === 'bigint') return { type: 'integer', value: v.toString() };
  if (Number.isInteger(v)) return { type: 'integer', value: String(v) };
  return { type: 'float', value: v };
}

function decodeValue(cell: unknown): SqlValue {
  if (!isRecord(cell)) throw new Error('Invalid Turso cell');
  switch (cell?.type) {
    case 'null':
      return null;
    case 'integer':
      return Number(cell.value);
    case 'float':
      return typeof cell.value === 'number' ? cell.value : Number(cell.value);
    case 'text':
      if (typeof cell.value !== 'string') throw new Error('Invalid Turso text');
      return cell.value;
    default:
      throw new Error('Unsupported Turso cell');
  }
}

// Runs one statement and returns rows as plain objects keyed by column name.
export async function query<T extends Record<string, SqlValue>>(env: DatabaseConfig, sql: string, args: SqlArg[] = []): Promise<T[]> {
  if (!env.TURSO_URL || !env.TURSO_TOKEN) throw new Error('Turso credentials are missing');
  const body = await fetchJson(`${env.TURSO_URL}/v2/pipeline`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${env.TURSO_TOKEN}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        { type: 'execute', stmt: { sql, args: args.map(encodeArg) } },
        { type: 'close' },
      ],
    }),
  }, 10_000, (phase, ms) => env.timing?.(`db-${phase}`, ms));

  const first: unknown = isRecord(body) && Array.isArray(body.results) ? body.results[0] : null;
  // The pipeline returns 200 even when a statement fails; the error is in-band.
  if (!isRecord(first)) throw new Error('Invalid Turso result');
  if (first.type === 'error') throw new Error('Turso statement failed');

  const result = isRecord(first.response) ? first.response.result : null;
  if (!isRecord(result) || !Array.isArray(result.cols) || !Array.isArray(result.rows)) {
    throw new Error('Invalid Turso result');
  }
  // Turso's own execution time: whatever db-wait adds beyond this is network and connection.
  if (typeof result.query_duration_ms === 'number') {
    env.timing?.('db-query', result.query_duration_ms,
      typeof result.rows_read === 'number' ? `rows read ${result.rows_read}` : undefined);
  }
  const cols =result.cols.map((c: unknown) => {
    if (!isRecord(c) || typeof c.name !== 'string') throw new Error('Invalid Turso column');
    return c.name;
  });
  return result.rows.map((row: unknown) => {
    if (!Array.isArray(row) || row.length !== cols.length) throw new Error('Invalid Turso row');
    return Object.fromEntries(row.map((cell: unknown, i: number) => [cols[i], decodeValue(cell)])) as T;
  });
}
