import { readdirSync } from 'node:fs';
import { join } from 'node:path';

const roots = [
  'frontend/src',
  'backend/src',
  'mcp',
  'api',
  'tests',
  'scripts',
  'frontend/public/css',
  'frontend/public/js',
];
const supported = /\.(?:[cm]?[jt]sx?|css|html|sql|json|md|webp|woff2|txt)$/i;
function tree(dir, prefix = '') {
  const files = readdirSync(dir, { withFileTypes: true }).filter(
    (f) =>
      !f.name.startsWith('.') &&
      !['node_modules', 'dist', 'tailwind-ui.css'].includes(f.name) &&
      !f.name.includes('.bundle.') &&
      (f.isDirectory() || (f.isFile() && supported.test(f.name))),
  );
  files.sort(
    (a, b) =>
      Number(b.isDirectory()) - Number(a.isDirectory()) || a.name.localeCompare(b.name, 'en'),
  );
  files.forEach((file, i) => {
    const last = i === files.length - 1;
    console.log(prefix + (last ? '└── ' : '├── ') + file.name + (file.isDirectory() ? '/' : ''));
    if (file.isDirectory()) tree(join(dir, file.name), prefix + (last ? '    ' : '│   '));
  });
}
for (const root of roots) {
  console.log(root + '/');
  tree(root);
}
