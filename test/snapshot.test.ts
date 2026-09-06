import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { refreshSnapshot } from '../scripts/snapshot.ts';
import { spawnSync } from 'node:child_process';

test('refresh preserves a good snapshot on failure and replaces it completely on success', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'site-snapshot-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  t.mock.method(console, 'log', () => {});
  const path = join(dir, 'feed.json');
  await writeFile(path, '{"count":3}\n');
  await assert.rejects(refreshSnapshot(path, () => { throw new Error('invalid feed'); }), /Refresh failed/);
  assert.equal(await readFile(path, 'utf8'), '{"count":3}\n');
  await refreshSnapshot(path, () => ({ count: 0 }));
  assert.deepEqual(JSON.parse(await readFile(path, 'utf8')), { count: 0 });
  assert.deepEqual(await readdir(dir), ['feed.json']);
  await assert.rejects(refreshSnapshot(join(dir, 'missing', 'feed.json'), () => ({})), /Could not write/);
});

test('TypeScript updater entrypoints exit nonzero without replacing snapshots on upstream failure', async () => {
  for (const [script, snapshot] of [['aredn', 'aredn'], ['brandmeister', 'brandmeister'], ['discord-event', 'event']]) {
    const path = new URL(`../src/data/${snapshot}.json`, import.meta.url);
    const before = await readFile(path, 'utf8');
    const result = spawnSync(process.execPath, [
      '--import', 'data:text/javascript,globalThis.fetch=async()=>{throw new Error("offline fixture")}',
      `scripts/update-${script}.ts`,
    ], { cwd: new URL('..', import.meta.url), encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Refresh failed/);
    assert.equal(await readFile(path, 'utf8'), before);
  }
});
