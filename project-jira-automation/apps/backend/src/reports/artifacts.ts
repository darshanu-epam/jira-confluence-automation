import { createHash } from 'node:crypto';
import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join, normalize, relative, resolve, sep } from 'node:path';

// Artifact storage. Files are written atomically (temp file, then rename) under a dated folder.
// Only relative storage keys are persisted; absolute paths never leave this module.

export interface StoredArtifact {
  storageKey: string;
  sha256: string;
  byteSize: number;
}

const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// Accepts only a single-segment file name with no separators, so a crafted name cannot escape
// the run folder.
export const assertSafeFileName = (fileName: string): void => {
  if (!SAFE_SEGMENT.test(fileName) || fileName.includes('..')) {
    throw new Error('Artifact file name is not allowed');
  }
};

export const storeArtifact = async (options: {
  outputRoot: string;
  runDate: string;
  runId: string;
  fileName: string;
  content: Buffer | string;
}): Promise<StoredArtifact> => {
  assertSafeFileName(options.fileName);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(options.runDate)) {
    throw new Error('Artifact run date must be YYYY-MM-DD');
  }
  assertSafeFileName(options.runId);

  const root = resolve(options.outputRoot);
  const storageKey = [options.runDate, options.runId, options.fileName].join('/');
  const finalPath = normalize(join(root, options.runDate, options.runId, options.fileName));
  if (isAbsolute(relative(root, finalPath)) || relative(root, finalPath).startsWith(`..${sep}`)) {
    throw new Error('Artifact path escapes the output root');
  }

  const data =
    typeof options.content === 'string' ? Buffer.from(options.content, 'utf8') : options.content;
  const sha256 = createHash('sha256').update(data).digest('hex');

  const directory = join(root, options.runDate, options.runId);
  await mkdir(directory, { recursive: true });
  const tempPath = `${finalPath}.${process.pid}.tmp`;
  try {
    await writeFile(tempPath, data, { flag: 'wx' });
    await rename(tempPath, finalPath);
  } catch (error) {
    await rm(tempPath, { force: true });
    throw error;
  }
  return { storageKey, sha256, byteSize: data.byteLength };
};
