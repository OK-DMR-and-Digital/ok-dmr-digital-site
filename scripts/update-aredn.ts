#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { fetchNodes } from '../src/lib/aredn.ts';
import { readConfig } from '../src/server/config.ts';
import { refreshSnapshot } from './snapshot.ts';

const config = readConfig(process.env);
const path = fileURLToPath(new URL('../src/data/aredn.json', import.meta.url));
await refreshSnapshot(path, async () => fetchNodes(config.aredn));
