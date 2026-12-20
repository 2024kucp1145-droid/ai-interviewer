import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-frontend.mjs')], {
  cwd: root,
  stdio: 'inherit',
});

const srcDir = path.join(root, 'frontend', 'public');
const outDir = path.join(root, 'public');

if (!fs.existsSync(srcDir)) {
  throw new Error(`Missing frontend static directory: ${srcDir}`);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.cpSync(srcDir, outDir, { recursive: true });
console.log(`Copied static frontend assets from ${srcDir} to ${outDir}`);
