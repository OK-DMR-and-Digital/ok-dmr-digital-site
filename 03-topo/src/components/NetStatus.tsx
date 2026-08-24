import { useEffect, useState } from 'react';
import { nets } from '../data/site';

type Net = (typeof nets)[number];

function nextOccurrence(net: Net, from: Date): Date {
  const [h, m] = net.time.split(':').map(Number);
  const d = new Date(from);
  d.setHours(h, m, 0, 0);
  let delta = (net.dayIndex - d.getDay() + 7) % 7;
  if (delta === 0 && d.getTime() <= from.getTime()) delta = 7;
  d.setDate(d.getDate() + delta);
  return d;
}

function until(ms: number) {
  const mins = Math.max(0, Math.floor(ms / 60000));
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

export default function NetStatus() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(id);
  }, []);

  const ordered = now
    ? nets
        .map((n) => ({ net: n, at: nextOccurrence(n, now) }))
        .sort((a, b) => a.at.getTime() - b.at.getTime())
    : nets.map((n) => ({ net: n, at: null as Date | null }));

  return (
    <div className="cols cols-2">
      {ordered.map(({ net, at }, i) => (
        <div
          key={net.name}
          className={i === 0 && now ? 'card card-moss' : 'card'}
          style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
            <span className={`pill pill-${net.mode}`}>{net.mode}</span>
            {at && (
              <span
                className="mono"
                style={{
                  fontSize: 12,
                  color: i === 0 ? 'var(--moss-2)' : 'var(--bark-3)',
                  fontWeight: 500,
                }}
              >
                {i === 0 ? 'NEXT · ' : ''}
                in {until(at.getTime() - now!.getTime())}
              </span>
            )}
          </div>
          <h3 style={{ fontSize: 22 }}>{net.name}</h3>
          <div style={{ fontWeight: 500 }}>
            {net.day}s at {net.time}
          </div>
          <div className="mono" style={{ fontSize: 13, color: 'var(--bark-2)' }}>
            {net.where}
          </div>
          <p className="muted" style={{ margin: '4px 0 0', fontSize: 15 }}>
            {net.note}
          </p>
        </div>
      ))}
    </div>
  );
}
