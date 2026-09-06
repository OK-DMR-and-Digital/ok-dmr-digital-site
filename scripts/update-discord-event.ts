#!/usr/bin/env node
import { fileURLToPath } from 'node:url';
import { fetchEvent } from '../src/lib/discord-event.ts';
import { readConfig } from '../src/server/config.ts';
import { refreshSnapshot } from './snapshot.ts';

const config = readConfig(process.env);
const path = fileURLToPath(new URL('../src/data/event.json', import.meta.url));
await refreshSnapshot(path, async () => (await fetchEvent(config.event)).data);
