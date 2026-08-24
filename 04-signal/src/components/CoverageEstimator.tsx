import { useMemo, useState } from 'react';

/**
 * Radio-horizon estimator. Uses the standard 4/3-earth approximation:
 *
 *   d(miles) ≈ 1.415 · √h(feet)
 *
 * summed over both ends of the path. This is line-of-sight only — it knows
 * nothing about the hill between you and the site, so treat it as a ceiling
 * rather than a promise.
 */

const SITES = [
  { name: 'OKC Downtown', height: 700, modes: 'FM · DMR · AREDN' },
  { name: 'Edmond', height: 340, modes: 'FM · AREDN' },
  { name: 'Norman', height: 180, modes: 'DMR' },
  { name: 'Typical member node', height: 25, modes: 'Meshtastic · MeshCore' },
];

const horizonMiles = (feet: number) => 1.415 * Math.sqrt(Math.max(feet, 0));

function Slider({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (n: number) => void;
}) {
  return (
    <label style={{ display: 'block' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'baseline',
          marginBottom: 8,
        }}
      >
        <span style={{ fontSize: 15, fontWeight: 500 }}>{label}</span>
        <span className="mono" style={{ fontSize: 15, color: 'var(--accent)' }}>
          {value} {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: 'var(--accent)' }}
      />
    </label>
  );
}

export default function CoverageEstimator() {
  const [height, setHeight] = useState(20);

  const results = useMemo(() => {
    const mine = horizonMiles(height);
    return SITES.map((s) => {
      const reach = mine + horizonMiles(s.height);
      return { ...s, reach };
    });
  }, [height]);

  const best = results[0]!;

  return (
    <div className="cols cols-2" style={{ alignItems: 'stretch' }}>
      <div className="card card-hi">
        <div className="eyebrow">Your station</div>
        <h3 style={{ fontSize: 24, margin: '12px 0 22px' }}>How high is your antenna?</h3>

        <Slider
          label="Height above ground"
          value={height}
          min={3}
          max={120}
          step={1}
          unit="ft"
          onChange={setHeight}
        />

        <div
          style={{
            marginTop: 26,
            paddingTop: 20,
            borderTop: '1px solid var(--line)',
          }}
        >
          <div className="eyebrow">Your own radio horizon</div>
          <div className="figure" style={{ fontSize: 46, marginTop: 6 }}>
            {horizonMiles(height).toFixed(1)}
            <span className="mono" style={{ fontSize: 18, color: 'var(--fg-3)', marginLeft: 6 }}>
              mi
            </span>
          </div>
          <p className="faint" style={{ fontSize: 14, margin: '6px 0 0' }}>
            Line of sight over flat ground. Add the site's own horizon to get the usable path
            length below.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="eyebrow">Estimated reach</div>
        <h3 style={{ fontSize: 24, margin: '12px 0 20px' }}>Paths to our sites</h3>

        <div style={{ display: 'grid', gap: 14 }}>
          {results.map((r) => {
            const pct = Math.min(100, (r.reach / (best.reach * 1.05)) * 100);
            return (
              <div key={r.name}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                    gap: 12,
                    marginBottom: 6,
                  }}
                >
                  <span style={{ fontSize: 15, fontWeight: 500 }}>{r.name}</span>
                  <span className="mono" style={{ fontSize: 14, color: 'var(--fg-2)' }}>
                    {r.reach.toFixed(0)} mi
                  </span>
                </div>
                <div
                  style={{
                    height: 6,
                    background: 'var(--bg-2)',
                    border: '1px solid var(--line)',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: 'var(--accent)',
                      transition: 'width 120ms linear',
                    }}
                  />
                </div>
                <div className="faint" style={{ fontSize: 12, marginTop: 4 }}>
                  {r.height.toLocaleString()} ft · {r.modes}
                </div>
              </div>
            );
          })}
        </div>

        <p className="faint" style={{ fontSize: 13, margin: '22px 0 0' }}>
          Line-of-sight ceiling only — it knows nothing about the hill in between. Real
          coverage is on the map, and the honest test is keying up and listening.
        </p>
      </div>
    </div>
  );
}
