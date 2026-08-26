import { useState } from 'react';
import { meshSettings } from '../data/site';

const keys = ['meshtastic', 'meshcore'] as const;
type Key = (typeof keys)[number];

export default function SettingsTabs() {
  const [active, setActive] = useState<Key>('meshtastic');
  const [copied, setCopied] = useState(false);
  const set = meshSettings[active];

  async function copy() {
    const text = `${set.label}\n${set.rows.map((r) => `${r.key}: ${r.value}`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          gap: 12,
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 18,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            gap: 4,
            padding: 4,
            borderRadius: 999,
            background: 'var(--bg-2)',
          }}
        >
          {keys.map((k) => (
            <button
              key={k}
              onClick={() => setActive(k)}
              style={{
                font: 'inherit',
                fontSize: 15,
                fontWeight: 600,
                padding: '9px 20px',
                borderRadius: 999,
                border: 0,
                cursor: 'pointer',
                background: active === k ? 'var(--bg-1)' : 'transparent',
                color: active === k ? 'var(--fg)' : 'var(--fg-3)',
                boxShadow: active === k ? 'inset 0 0 0 1px var(--line-2)' : 'none',
              }}
            >
              {meshSettings[k].label}
            </button>
          ))}
        </div>

        <button
          onClick={copy}
          style={{
            font: 'inherit',
            fontSize: 14,
            fontWeight: 600,
            padding: '9px 18px',
            borderRadius: 999,
            border: '1px solid var(--line)',
            background: 'var(--bg-2)',
            cursor: 'pointer',
            color: copied ? 'var(--accent)' : 'var(--fg-2)',
          }}
        >
          {copied ? '✓ Copied' : 'Copy all'}
        </button>
      </div>

      <p className="muted" style={{ marginBottom: 18 }}>
        {set.blurb}
      </p>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="tbl">
          <thead>
            <tr>
              <th style={{ width: '45%' }}>Parameter</th>
              <th>Required value</th>
            </tr>
          </thead>
          <tbody>
            {set.rows.map((r) => (
              <tr key={r.key}>
                <td className="muted">{r.key}</td>
                <td className="mono" style={{ fontWeight: 500 }}>
                  {r.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
