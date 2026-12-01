import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export class EvidenceStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.filePath = resolve(dataDir, 'evidence.jsonl');
    this.entries = [];
    this.ready = this.#load();
  }

  async #load() {
    await mkdir(this.dataDir, { recursive: true });
    try {
      const source = await readFile(this.filePath, 'utf8');
      this.entries = source
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line));
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }

  async append(entry) {
    await this.ready;
    this.entries.push(entry);
    await appendFile(this.filePath, `${JSON.stringify(entry)}\n`, { mode: 0o600 });
    return entry;
  }

  async recent(limit = 20) {
    await this.ready;
    return this.entries.slice(-Math.max(1, Math.min(limit, 100))).reverse();
  }
}
