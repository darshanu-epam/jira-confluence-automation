import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { storeArtifact, assertSafeFileName } from './artifacts.js';
import { buildDeck } from './deck.js';
import {
  availabilityLabel,
  buildReportModel,
  REPORT_MODEL_VERSION,
  type ReportModel,
} from './model.js';
import { buildNarrative } from './narrative.js';

const baseModel = (overrides: Partial<ReportModel> = {}): ReportModel =>
  buildReportModel({
    runId: 'run-1',
    generatedAt: '2025-01-10T10:00:00+05:30',
    windows: {
      current: { start: '2025-01-06T00:00:00+05:30', end: '2025-01-10T18:00:00+05:30' },
      previous: null,
    },
    dataAvailability: { jira: 'available', confluence: 'unavailable', activeSprint: 'unavailable' },
    incidents: { current: null, previous: null },
    sla: { current: null, previous: null },
    problems: { current: null, previous: null },
    serviceRequests: { current: null, previous: null },
    sprint: null,
    breaches: [],
    commentary: { highlights: [], nextSteps: [], revisionId: null },
    provenance: [],
    ...overrides,
  });

describe('report model', () => {
  it('stamps the schema version and marks RAID out of scope', () => {
    const model = baseModel();
    expect(model.schemaVersion).toBe(REPORT_MODEL_VERSION);
    expect(model.raid).toEqual({ status: 'out_of_scope' });
  });

  it('labels unavailable values with their reason instead of a number', () => {
    expect(availabilityLabel({ status: 'unavailable', reason: 'no points' })).toBe(
      'Unavailable: no points',
    );
    expect(availabilityLabel(undefined)).toBe('Not collected');
  });
});

describe('narrative', () => {
  it('reports SLA as unavailable rather than 0% when there is no measurement', () => {
    const lines = buildNarrative(baseModel());
    expect(lines.join(' ')).toContain('SLA compliance is unavailable');
    expect(lines.join(' ')).not.toContain('0%');
  });

  it('uses only values present in the model', () => {
    const model = baseModel({
      sla: {
        current: {
          compliancePercent: { status: 'available', value: 75 },
          metCount: { status: 'available', value: 3 },
          breachedCount: { status: 'available', value: 1 },
        },
        previous: null,
      },
    });
    expect(buildNarrative(model).join(' ')).toContain('SLA compliance is 75%.');
  });
});

// Reads entry names from the zip central directory, located through the end-of-central-directory
// record. Names are length-prefixed there, so no guessing over binary data is needed.
const entryNames = (buffer: Buffer): string[] => {
  const EOCD_SIGNATURE = 0x06054b50;
  const CENTRAL_SIGNATURE = 0x02014b50;
  let eocd = -1;
  for (let offset = buffer.length - 22; offset >= 0; offset -= 1) {
    if (buffer.readUInt32LE(offset) === EOCD_SIGNATURE) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw new Error('Not a zip file');
  const count = buffer.readUInt16LE(eocd + 10);
  let offset = buffer.readUInt32LE(eocd + 16);
  const names: string[] = [];
  for (let index = 0; index < count; index += 1) {
    if (buffer.readUInt32LE(offset) !== CENTRAL_SIGNATURE) throw new Error('Bad central directory');
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    names.push(buffer.toString('utf8', offset + 46, offset + 46 + nameLength));
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return names;
};

describe('deck', () => {
  it('builds a PowerPoint package with one slide per section and no embedded images', async () => {
    const buffer = await buildDeck(baseModel());
    expect(buffer.subarray(0, 2).toString('latin1')).toBe('PK');
    const names = entryNames(buffer);
    const slides = names.filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name));
    // Cover, summary, incidents, SLA, problems, sprint, and RAID.
    expect(slides).toHaveLength(7);
    // ppt/media/ may exist as an empty directory marker; no image file may be embedded.
    expect(
      names.some((name) => /^ppt\/media\/.+\.(png|jpe?g|gif|bmp|emf|wmf|svg)$/i.test(name)),
    ).toBe(false);
  });
});

describe('artifact storage', () => {
  let root: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'report-artifacts-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('writes the file under a dated run folder with a matching SHA-256 and relative key', async () => {
    const content = Buffer.from('metrics');
    const stored = await storeArtifact({
      outputRoot: root,
      runDate: '2025-01-10',
      runId: 'run-1',
      fileName: 'metrics.json',
      content,
    });
    expect(stored.storageKey).toBe('2025-01-10/run-1/metrics.json');
    expect(stored.sha256).toBe(createHash('sha256').update(content).digest('hex'));
    expect(stored.byteSize).toBe(content.byteLength);
    expect(await readFile(join(root, '2025-01-10', 'run-1', 'metrics.json'), 'utf8')).toBe(
      'metrics',
    );
  });

  it('rejects traversal in file names and run identifiers', async () => {
    await expect(
      storeArtifact({
        outputRoot: root,
        runDate: '2025-01-10',
        runId: 'run-1',
        fileName: '../escape.json',
        content: '',
      }),
    ).rejects.toThrow('not allowed');
    await expect(
      storeArtifact({
        outputRoot: root,
        runDate: '2025-01-10',
        runId: '..',
        fileName: 'a.json',
        content: '',
      }),
    ).rejects.toThrow('not allowed');
    expect(() => assertSafeFileName('deck.pptx')).not.toThrow();
  });

  it('leaves no temporary file behind after a successful write', async () => {
    await storeArtifact({
      outputRoot: root,
      runDate: '2025-01-10',
      runId: 'run-1',
      fileName: 'deck.pptx',
      content: 'x',
    });
    expect(await readdir(join(root, '2025-01-10', 'run-1'))).toEqual(['deck.pptx']);
  });
});
