// Minimal Turso client over the libSQL HTTP pipeline API.
//
// Hand-rolled rather than @libsql/client because the Worker runtime only needs
// fetch, and the ESP32 poller speaks this same wire format -- one encoding to
// understand instead of two. Read-only by design: the site never writes, so
// TURSO_TOKEN should be a read-only token (turso db tokens create --read-only).

// Pipeline args are typed, and integers travel as STRINGS so 64-bit values
// survive JSON. Floats travel as bare numbers.
export function encodeArg(v) {
  if (v === null || v === undefined) return { type: 'null' };
  if (typeof v === 'string') return { type: 'text', value: v };
  if (typeof v === 'bigint') return { type: 'integer', value: v.toString() };
  if (Number.isInteger(v)) return { type: 'integer', value: String(v) };
  return { type: 'float', value: v };
}

function decodeValue(cell) {
  switch (cell?.type) {
    case 'null':
      return null;
    case 'integer':
      return Number(cell.value);
    case 'float':
      return typeof cell.value === 'number' ? cell.value : Number(cell.value);
    case 'text':
      return cell.value;
    default:
      return cell?.value ?? null;
  }
}

// Runs one statement and returns rows as plain objects keyed by column name.
export async function query(env, sql, args = []) {
  const res = await fetch(`${env.TURSO_URL}/v2/pipeline`, {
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
  });

  if (!res.ok) throw new Error(`turso http ${res.status}: ${await res.text()}`);

  const body = await res.json();
  const first = body.results?.[0];
  // The pipeline returns 200 even when a statement fails; the error is in-band.
  if (first?.type === 'error') throw new Error(`turso: ${first.error?.message ?? 'unknown'}`);

  const result = first?.response?.result;
  const cols = (result?.cols ?? []).map((c) => c.name);
  return (result?.rows ?? []).map((row) =>
    Object.fromEntries(row.map((cell, i) => [cols[i], decodeValue(cell)])),
  );
}
