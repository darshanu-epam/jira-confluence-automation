import { readFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';

// Reads an artifact's bytes from the output root. The storage key is resolved under the root and
// rejected if it leaves it, so a stored key cannot be used to read any other file.
export const readArtifactFile = async (storageKey: string): Promise<Buffer> => {
  const root = resolve(process.env.ARTIFACT_OUTPUT_ROOT ?? 'data/output');
  const target = resolve(join(root, storageKey));
  const inside = relative(root, target);
  if (isAbsolute(storageKey) || inside.startsWith('..') || isAbsolute(inside)) {
    throw new Error('Artifact path escapes the output root');
  }
  return readFile(target);
};
