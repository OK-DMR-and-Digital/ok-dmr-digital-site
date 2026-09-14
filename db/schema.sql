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

-- Current value of every metric. A plain GROUP BY node, metric with MAX(ts)
-- walks every row in samples -- ~47k rows read per call and growing with
-- history. SQLite will not skip between groups on its own, so this does it
-- explicitly: seek to each node, then each of its metrics, then the last ts in
-- that key range. Rows read track node x metric (~190), not history.
--
-- IF NOT EXISTS leaves an existing view alone; to change a live database,
-- DROP VIEW latest first.
CREATE VIEW IF NOT EXISTS latest AS
WITH RECURSIVE
  n(node) AS (
    SELECT (SELECT s.node FROM samples s ORDER BY s.node LIMIT 1)
    UNION ALL
    SELECT (SELECT s.node FROM samples s WHERE s.node > n.node ORDER BY s.node LIMIT 1)
      FROM n WHERE n.node IS NOT NULL
  ),
  p(node, metric) AS (
    SELECT n.node, (SELECT s.metric FROM samples s WHERE s.node = n.node ORDER BY s.metric LIMIT 1)
      FROM n WHERE n.node IS NOT NULL
    UNION ALL
    SELECT p.node, (SELECT s.metric FROM samples s WHERE s.node = p.node AND s.metric > p.metric ORDER BY s.metric LIMIT 1)
      FROM p WHERE p.metric IS NOT NULL
  )
SELECT p.node AS node, p.metric AS metric, x.ts AS ts, x.value AS value
  FROM p
  JOIN samples x
    ON x.node = p.node AND x.metric = p.metric
   AND x.ts = (SELECT s.ts FROM samples s WHERE s.node = p.node AND s.metric = p.metric ORDER BY s.ts DESC LIMIT 1)
 WHERE p.metric IS NOT NULL;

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
