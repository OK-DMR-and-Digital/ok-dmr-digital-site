#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { fetchRepeaters } from '../src/lib/brandmeister.ts';
import { readConfig } from '../src/server/config.ts';
import { refreshSnapshot } from './snapshot.ts';

const config = readConfig(process.env);
const path = fileURLToPath(new URL('../src/data/brandmeister.json', import.meta.url));
await refreshSnapshot(path, async () => fetchRepeaters(config.brandmeister));
