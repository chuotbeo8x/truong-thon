import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootCore = path.resolve(__dirname, '../../src/core');
const destCore = path.resolve(__dirname, '../src/_core');

fs.rmSync(destCore, { recursive: true, force: true });
fs.mkdirSync(destCore, { recursive: true });

for (const entry of fs.readdirSync(rootCore, { withFileTypes: true })) {
  if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
  fs.copyFileSync(path.join(rootCore, entry.name), path.join(destCore, entry.name));
}
