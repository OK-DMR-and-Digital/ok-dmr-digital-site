import { useMemo, useState } from 'react';
import { repeaters } from '../data/site';

const FILTERS = ['All', 'FM', 'DMR', 'AREDN'] as const;

export default function RepeaterTable() {
  const [mode, setMode] = useState<(typeof FILTERS)[number]>('All');
  const [q, setQ] = useState('');

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return repeaters.filter((r) => {
      if (mode !== 'All' && r.mode !== mode) return false;
      if (!needle) return true;
      return `${r.name} ${r.callsign} ${r.dmrId ?? ''} ${r.freq} ${r.location} ${r.note} ${r.band}`
        .toLowerCase()
        .includes(needle);
    });
  }, [mode, q]);

  return (
    <div>
      <div
        style={{
          display: 'flex',
          gap: 14,
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 18,
        }}
      >
        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setMode(f)}
              style={{
                font: 'inherit',
                fontSize: 14,
                fontWeight: 600,
                padding: '8px 17px',
                borderRadius: 999,
                cursor: 'pointer',
                border: '1px solid',
                borderColor: mode === f ? 'var(--moss)' : 'var(--edge)',
                background: mode === f ? 'var(--moss)' : 'var(--surface)',
                color: mode === f ? 'var(--on-accent)' : 'var(--bark-2)',
              }}
            >
              {f}
            </button>
          ))}
        </div>

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search sites…"
          aria-label="Search repeaters"
          style={{
            flex: '1 1 220px',
            maxWidth: 300,
            font: 'inherit',
            fontSize: 15,
            padding: '10px 16px',
            borderRadius: 999,
            border: '1px solid var(--edge)',
            background: 'var(--surface)',
            color: 'var(--bark)',
            outline: 'none',
          }}
        />
      </div>

      <div
        className="card"
        style={{ padding: 0, overflow: 'hidden' }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table className="tbl" style={{ minWidth: 660 }}>
            <thead>
              <tr>
                <th>Site</th>
                <th>Mode</th>
                <th>Output</th>
                <th>Offset</th>
                <th>Tone / CC</th>
                <th>Location</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.name}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{r.name}</div>
                    <div className="mono faint" style={{ fontSize: 13 }}>
                      {r.callsign}
                      {r.dmrId && ` \u00b7 ID ${r.dmrId}`}
                      {r.network && ` \u00b7 ${r.network}`}
                    </div>
                    <div className="muted" style={{ fontSize: 14 }}>
                      {r.note}
                    </div>
                  </td>
                  <td>
                    <span className={`pill pill-${r.mode}`}>{r.mode}</span>
                  </td>
                  <td className="mono">{r.freq}</td>
                  <td className="mono muted">{r.offset}</td>
                  <td className="mono muted">{r.tone}</td>
                  <td className="muted" style={{ fontSize: 15 }}>
                    {r.location}
                  </td>
                  <td style={{ fontSize: 14, whiteSpace: 'nowrap' }}>
                    {r.status === 'online' ? (
                      <span style={{ color: 'var(--moss)', fontWeight: 600 }}>● In service</span>
                    ) : (
                      <span style={{ color: 'var(--clay)', fontWeight: 600 }}>● Maintenance</span>
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={7} className="muted" style={{ textAlign: 'center', padding: 36 }}>
                    No sites match that filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <p className="muted" style={{ fontSize: 14, marginTop: 12 }}>
        Showing {rows.length} of {repeaters.length} sites. Status is updated by hand after
        each site visit, so assume a few days of lag.
      </p>
    </div>
  );
}
