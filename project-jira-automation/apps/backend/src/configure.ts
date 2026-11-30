import { readFile } from 'node:fs/promises';
import { createPool, readDatabaseConfig } from './storage/database.js';
import {
  ConfigurationValidationError,
  createConfigurationRevision,
  validateConfiguration,
} from './storage/configuration-repository.js';

// Host-local administration only: reads a JSON file, validates it, and creates a new active
// revision. It opens no network listener and has no UI or HTTP entry point.
const [command, filePath] = process.argv.slice(2);

const usage = 'Usage: node dist/configure.js <validate|activate> <configuration.json>';

if (!command || !filePath || (command !== 'validate' && command !== 'activate')) {
  console.error(usage);
  process.exitCode = 2;
} else {
  // Strip a UTF-8 byte-order mark that some Windows editors add.
  const text = (await readFile(filePath, 'utf8')).replace(/^\uFEFF/, '');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    console.error('Configuration file is not valid JSON');
    process.exitCode = 1;
    process.exit();
  }

  if (command === 'validate') {
    try {
      validateConfiguration(raw);
      console.info('Configuration is valid; nothing was written');
    } catch (error) {
      reportInvalid(error);
    }
  } else {
    const pool = createPool(readDatabaseConfig());
    try {
      const revision = await createConfigurationRevision(pool, raw, true);
      console.info(`Activated configuration revision ${String(revision.revisionNumber)}`);
    } catch (error) {
      reportInvalid(error);
    } finally {
      await pool.end();
    }
  }
}

function reportInvalid(error: unknown): void {
  if (error instanceof ConfigurationValidationError) {
    console.error('Configuration rejected:');
    for (const issue of error.issues) {
      console.error(`  - ${issue}`);
    }
    process.exitCode = 1;
    return;
  }
  throw error;
}
