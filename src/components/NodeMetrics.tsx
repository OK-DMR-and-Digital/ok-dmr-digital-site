// Hydrates at idle; the row observer delays fetching until expansion.

import { useEffect, useMemo, useRef, useState } from 'react';
import './NodeMetrics.css';
import { areaY, defineChart, lineY } from '@tanstack/charts';
import { scaleLinear } from '@tanstack/charts/scales/linear';
import { tooltip } from '@tanstack/charts/tooltip';
import { Chart } from '@tanstack/charts/react';

import type { MetricPoint as Point, MetricsPayload } from '../lib/metrics.ts';

const TIME = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' });
const STAMP = new Intl.DateTimeFormat([], {
  weekday: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
const ONE_DP = new Intl.NumberFormat([], { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export default function NodeMetrics({ node }: { node: string }) {
  const host = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
  const [points, setPoints] = useState<Point[]>([]);

  useEffect(() => {
    const row = host.current?.closest('tr');
    if (!row) return;

    const sync = () => setOpen((was) => was || !row.hidden);
    sync(); // the row may already be open by the time this hydrates
    const observer = new MutationObserver(sync);
    observer.observe(row, { attributes: true, attributeFilter: ['hidden'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    let live = true;
    const controller = new AbortController();

    (async () => {
      try {
        const res = await fetch(
          `/api/metrics?node=${encodeURIComponent(node)}&series=soc_temp&hours=24`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error(`Metrics HTTP ${res.status}`);
        const data: MetricsPayload = await res.json();
        if (!data || !('series' in data) || data.unit !== 'C' || !Array.isArray(data.series)) {
          throw new Error('Invalid temperature response');
        }

        const series = data.series.find((entry) => entry.node === node);
        if (series && !Array.isArray(series.points)) throw new Error('Invalid temperature series');
        const rows = (series?.points ?? []).filter((p) => p && Number.isFinite(p.t) && Number.isFinite(p.v));
        if (live) {
          setPoints(rows);
          setStatus('ready');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('metrics load failed:', err);
        if (live) setStatus('error');
      }
    })();

    return () => {
      live = false;
      controller.abort();
    };
  }, [open, node]);

  // x stays numeric epoch seconds. ChartValue permits Date, but this version
  // ships no time scale (band/linear/ordinal/point only) and scaleLinear throws
  // "a quantitative scale factory requires numeric values" on a Date. So the
  // axis is numeric and the ticks are formatted as times instead.
  //
  // Explicit ticks on round 4-hour boundaries: left to itself the scale picks
  // round *numbers*, which on epoch seconds land at arbitrary times of day.
  const xTicks = useMemo(() => {
    if (!points.length) return [];
    const step = 4 * 3600;
    const last = points[points.length - 1].t;
    const out: number[] = [];
    for (let t = Math.ceil(points[0].t / step) * step; t <= last; t += step) out.push(t);
    return out;
  }, [points]);

  const stats = useMemo(() => {
    if (!points.length) return null;
    // The window is "whatever exists, up to 24 hours", so the label is derived
    // from the data rather than asserting 24 hours over a partly empty chart.
    const span = points[points.length - 1].t - points[0].t;
    return {
      now: points[points.length - 1].v,
      lo: Math.min(...points.map((p) => p.lo ?? p.v)),
      hi: Math.max(...points.map((p) => p.hi ?? p.v)),
      hours: Math.max(1, Math.round(span / 3600)),
    };
  }, [points]);

  const definition = useMemo(() => {
    if (!points.length) return null;

    // The min/max envelope sits behind the line: at 15-minute buckets an
    // average alone hides the short spikes that are the point of watching this.
    const hasBand = points.some((p) => p.lo != null && p.hi != null);

    return defineChart({
      marks: [
        ...(hasBand
          ? [
              areaY(points, {
                x: 't',
                y1: 'lo',
                y2: 'hi',
                fill: 'var(--chart-line)',
                fillOpacity: 0.16,
              }),
            ]
          : []),
        lineY(points, { x: 't', y: 'v', stroke: 'var(--chart-line)', strokeWidth: 2 }),
      ],
      scales: {
        x: {
          scale: scaleLinear,
          axis: { ticks: { values: xTicks, format: (v) => TIME.format(Number(v) * 1000) } },
        },
        y: {
          scale: scaleLinear,
          nice: true,
          grid: true,
          axis: { ticks: { format: (v) => ONE_DP.format(Number(v)) } },
        },
      },
      // The default tooltip prints the raw channels -- an epoch timestamp as a
      // comma-grouped integer, and a bare "y". These rows read from the datum
      // instead of the hovered channel, so the value is the row's temperature
      // whichever mark the pointer landed on (the band or the line).
      tooltip: {
        use: tooltip,
        className: 'n-tip',
        items: [
          { id: 'time', label: 'Time', text: (p) => STAMP.format(p.datum.t * 1000) },
          {
            id: 'temp',
            label: 'Temperature',
            text: (p) => `${ONE_DP.format(p.datum.v)} \u00b0C`,
          },
          {
            id: 'range',
            label: 'Range',
            text: (p) =>
              p.datum.lo != null && p.datum.hi != null
                ? `${ONE_DP.format(p.datum.lo)}\u2013${ONE_DP.format(p.datum.hi)} \u00b0C`
                : null,
          },
        ],
      },
    });
  }, [points, xTicks]);

  const body = () => {
    if (!open) return null;
    if (status === 'loading')
      return (
        <p className="n-msg n-loading" role="status">
          <span className="n-spinner" aria-hidden="true" />
          Loading temperature&hellip;
        </p>
      );
    if (status === 'error') return <p className="n-msg n-err">Could not load metrics right now.</p>;
    if (!stats || !definition)
      return <p className="n-msg">No temperature reported in the last 24 hours.</p>;

    return (
      <>
        {/* Three tiles rather than a number on every point: the chart carries the
            shape, these carry the values a reader actually quotes. */}
        <div className="n-stats">
          <div className="n-tile">
            <span className="n-tk">Now</span>
            <span className="n-tv">
              {ONE_DP.format(stats.now)}
              <abbr>&deg;C</abbr>
            </span>
          </div>
          <div className="n-tile">
            <span className="n-tk">24h low</span>
            <span className="n-tv">
              {ONE_DP.format(stats.lo)}
              <abbr>&deg;C</abbr>
            </span>
          </div>
          <div className="n-tile">
            <span className="n-tk">24h high</span>
            <span className="n-tv">
              {ONE_DP.format(stats.hi)}
              <abbr>&deg;C</abbr>
            </span>
          </div>
        </div>

        <figure className="n-fig">
          <figcaption>
            SoC temperature, last {stats.hours} hours
            <span> &mdash; line is the 15-minute average, band is the range within it</span>
          </figcaption>
          <Chart
            definition={definition}
            height={190}
            className="n-tsc"
            ariaLabel={`SoC temperature over the last ${stats.hours} hours: now ${ONE_DP.format(
              stats.now,
            )} degrees Celsius, low ${ONE_DP.format(stats.lo)}, high ${ONE_DP.format(stats.hi)}.`}
          />
        </figure>

        {/* A single series needs no legend, but it does need a table view. */}
        <details className="n-data">
          <summary>Show the numbers</summary>
          <div className="n-scroll">
            <table className="n-dt">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Average</th>
                  <th>Low</th>
                  <th>High</th>
                </tr>
              </thead>
              <tbody>
                {points.map((p) => (
                  <tr key={p.t}>
                    <td>{TIME.format(p.t * 1000)}</td>
                    <td>{ONE_DP.format(p.v)}</td>
                    <td>{ONE_DP.format(p.lo ?? p.v)}</td>
                    <td>{ONE_DP.format(p.hi ?? p.v)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </>
    );
  };

  return <div className="node-metrics" ref={host}>{body()}</div>;
}
