import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Fail the build if a secret-bearing name or a direct external API host appears in the bundle.
const bundleDirectory = fileURLToPath(new URL('../dist/', import.meta.url));
const forbidden = [
  'JIRA_API_TOKEN',
  'CONFLUENCE_API_TOKEN',
  'DB_PASSWORD',
  'POSTGRES_PASSWORD',
  'atlassian.net',
  'OUTLOOK_BRIDGE',
];

const files = await readdir(bundleDirectory, { recursive: true });
const failures = [];
for (const file of files) {
  if (!/\.(js|css|html)$/.test(file)) continue;
  const content = await readFile(join(bundleDirectory, file), 'utf8');
  for (const term of forbidden) {
    if (content.includes(term)) failures.push(`${file} contains ${term}`);
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'));
  process.exit(1);
}
console.info(`Bundle check passed for ${String(files.length)} files`);
