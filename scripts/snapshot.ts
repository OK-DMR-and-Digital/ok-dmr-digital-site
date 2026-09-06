import { rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

export async function refreshSnapshot(path: string, load: () => unknown | Promise<unknown>) {
  let data;
  try {
    data = await load();
  } catch (error) {
    throw new Error(`Refresh failed; keeping ${path}`, { cause: error });
  }
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify(data, null, 2) + '\n', { flag: 'wx' });
    await rename(temporary, path);
  } catch (error) {
    throw new Error(`Could not write snapshot ${path}`, { cause: error });
  } finally {
    await rm(temporary, { force: true });
  }
  console.log(`Updated ${path}`);
}
