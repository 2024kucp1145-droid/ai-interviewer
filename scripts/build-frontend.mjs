import path from 'node:path';
import { execFileSync } from 'node:child_process';
import esbuild from 'esbuild';

const root = process.cwd();
const tailwindBin = path.join(root, 'node_modules', '.bin', process.platform === 'win32' ? 'tailwindcss.cmd' : 'tailwindcss');

execFileSync(
  tailwindBin,
  [
    '-i', path.join(root, 'frontend', 'src', 'tailwind.css'),
    '-o', path.join(root, 'frontend', 'public', 'css', 'tailwind-ui.css'),
    '--minify'
  ],
  { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' }
);

await esbuild.build({
  entryPoints: [path.join(root, 'frontend', 'src', 'main.jsx')],
  bundle: true,
  minify: true,
  format: 'iife',
  jsx: 'automatic',
  target: ['es2020'],
  tsconfig: path.join(root, 'tsconfig.json'),
  alias: {
    '@': path.join(root, 'frontend', 'src')
  },
  outfile: path.join(root, 'frontend', 'public', 'js', 'react-ui.bundle.js')
});

console.log('Built Tailwind CSS and React UI bundle cleanly.');
