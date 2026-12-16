import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const distIndex = path.join(root, 'dist', 'index.html');
const targetDir = path.join(root, 'functions', 'assets');
const targetFile = path.join(targetDir, 'app-shell.html');

if (!fs.existsSync(distIndex)) {
  console.error('sync-app-shell: dist/index.html not found; run expo export --platform web first.');
  process.exit(1);
}

fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(distIndex, targetFile);
console.log('sync-app-shell: synced dist/index.html -> functions/assets/app-shell.html');
