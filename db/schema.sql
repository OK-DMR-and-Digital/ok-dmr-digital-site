-- Timeseries of node_exporter metrics scraped from the Meshtastic Pi node.
-- Written by the ESP32 poller every 5 minutes, read by /api/metrics.
--
-- One narrow table rather than a column per metric: adding a metric is a new
-- key, not a migration. Labels are folded into the key (fs_avail_root,
-- net_rx_eth0) because only one series of each is ever kept -- see METRICS in
-- src/lib/metrics.ts for the full list.

CREATE TABLE IF NOT EXISTS samples (
  node   TEXT    NOT NULL DEFAULT 'unknown-fix-me',
  ts     INTEGER NOT NULL,  -- unix seconds, UTC, from node_time_seconds
  metric TEXT    NOT NULL,
  value  REAL    NOT NULL,  -- float64: exact for integers below 2^53

  PRIMARY KEY (node, metric, ts)
) WITHOUT ROWID;

-- WITHOUT ROWID with that key order clusters rows by node, then metric, then
-- time -- which is exactly "one metric over a time range", the only shape the
-- site queries. No secondary index is needed or wanted.

-- Current value of every metric. Relies on SQLite's documented bare-column
-- rule: with MAX(ts), the un-aggregated `value` comes from that same row.
-- Cheap because MAX(ts) per group is a seek to the end of each key range.
CREATE VIEW IF NOT EXISTS latest AS
SELECT node, metric, MAX(ts) AS ts, value
FROM samples
GROUP BY node, metric;

-- Display names for nodes whose hostname is not what the site should show.
-- The poller stores whatever each Pi calls itself; renaming here needs no
-- access to the Pi, no reflash, and leaves history in samples untouched.
-- An alias must not equal another node's raw id, or /api/metrics could not
-- tell the two apart.
CREATE TABLE IF NOT EXISTS node_alias (
  node  TEXT NOT NULL PRIMARY KEY,  -- raw id, as written to samples.node
  alias TEXT NOT NULL UNIQUE
) WITHOUT ROWID;

-- Retention: ~4,300 rows/day, ~1.6M/year, under 100 MB. Nothing to prune.
