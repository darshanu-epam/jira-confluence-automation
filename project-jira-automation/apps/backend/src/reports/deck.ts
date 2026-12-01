import { createRequire } from 'node:module';
import { availabilityLabel, type ReportModel } from './model.js';
import { buildNarrative } from './narrative.js';

// pptxgenjs is CommonJS and its typings do not resolve as an ESM default constructor under
// NodeNext, so the constructor is loaded through createRequire and typed by its instance shape.
type Presentation = InstanceType<PptxGenConstructor>;
type PptxGenConstructor = new () => PptxInstance;
type PptxInstance = {
  layout: string;
  title: string;
  addSlide(): Slide;
  write(options: { outputType: 'nodebuffer' }): Promise<Buffer>;
};
type Slide = {
  addText(text: string, options: Record<string, unknown>): void;
  addTable(rows: unknown[][], options: Record<string, unknown>): void;
};
const PptxGenJS = createRequire(import.meta.url)('pptxgenjs') as PptxGenConstructor;

// Builds the stakeholder deck from the report model only. Images are never added: the pinned
// pptxgenjs version pulls in image-size, which has known DoS advisories on untrusted images.

const TITLE_FONT = 'Calibri';

type Row = string[];

const addTable = (slide: Slide, y: number, header: Row, rows: Row[]) => {
  const body = rows.length > 0 ? rows : [['No data', '']];
  slide.addTable(
    [header, ...body].map((row, index) =>
      row.map((cell) => ({ text: cell, options: { bold: index === 0 } })),
    ),
    {
      x: 0.5,
      y,
      w: 9,
      fontFace: TITLE_FONT,
      fontSize: 12,
      border: { type: 'solid', color: 'BFBFBF', pt: 0.5 },
    },
  );
};

const sectionSlide = (pres: Presentation, title: string): Slide => {
  const slide = pres.addSlide();
  slide.addText(title, {
    x: 0.5,
    y: 0.3,
    w: 9,
    h: 0.8,
    fontSize: 26,
    bold: true,
    fontFace: TITLE_FONT,
  });
  return slide;
};

const formatValue = (
  value: { status: string; value?: number; reason?: string } | null | undefined,
): string => {
  if (!value) return 'Not collected';
  return value.status === 'available'
    ? String(value.value)
    : `Unavailable (${value.reason ?? 'unknown'})`;
};

export const buildDeck = async (model: ReportModel): Promise<Buffer> => {
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';
  pres.title = `L3 Support Report ${model.windows.current.start}`;

  const cover = pres.addSlide();
  cover.addText('L3 Support Report', {
    x: 0.5,
    y: 1.8,
    w: 9,
    h: 1,
    fontSize: 36,
    bold: true,
    fontFace: TITLE_FONT,
  });
  cover.addText(`Window: ${model.windows.current.start} to ${model.windows.current.end} (IST)`, {
    x: 0.5,
    y: 3,
    w: 9,
    h: 0.6,
    fontSize: 16,
    fontFace: TITLE_FONT,
  });

  const summary = sectionSlide(pres, 'Summary');
  summary.addText(buildNarrative(model).join('\n'), {
    x: 0.5,
    y: 1.3,
    w: 9,
    h: 4,
    fontSize: 14,
    fontFace: TITLE_FONT,
    valign: 'top',
  });

  const incidents = sectionSlide(pres, 'Incidents');
  const inc = model.incidents.current;
  addTable(
    incidents,
    1.3,
    ['Metric', 'Value'],
    inc
      ? [
          ['Reported', formatValue(inc.reported)],
          ['Addressed', formatValue(inc.addressed)],
          ['Fixed', formatValue(inc.fixed)],
          ['Reopened', formatValue(inc.reopened)],
          ['MTTA (hours)', formatValue(inc.mttaHours)],
          ['MTTR (hours)', formatValue(inc.mttrHours)],
        ]
      : [],
  );

  const sla = sectionSlide(pres, 'SLA');
  addTable(
    sla,
    1.3,
    ['Measure', 'Value'],
    model.sla.current
      ? [
          ['Compliance', formatValue(model.sla.current.compliancePercent)],
          ['Met', formatValue(model.sla.current.metCount)],
          ['Breached', formatValue(model.sla.current.breachedCount)],
        ]
      : [],
  );
  if (model.breaches.length > 0) {
    addTable(
      sla,
      3.3,
      ['Issue', 'Metric', 'Priority'],
      model.breaches.map((breach) => [breach.issueKey, breach.metric, breach.priority]),
    );
  }

  const problems = sectionSlide(pres, 'Problems and service requests');
  const problemCounts = model.problems.current;
  const requestCounts = model.serviceRequests.current;
  addTable(
    problems,
    1.3,
    ['Measure', 'Problem', 'Service request'],
    [
      ['Reported', formatValue(problemCounts?.reported), formatValue(requestCounts?.reported)],
      ['Closed', formatValue(problemCounts?.closed), formatValue(requestCounts?.closed)],
      ['Open at end', formatValue(problemCounts?.openAtEnd), formatValue(requestCounts?.openAtEnd)],
    ],
  );

  const sprint = sectionSlide(pres, 'Sprint');
  addTable(
    sprint,
    1.3,
    ['Measure', 'Value'],
    model.sprint
      ? [
          ['Planned points', availabilityLabel(model.sprint.plannedPoints)],
          ['Added points', availabilityLabel(model.sprint.addedPoints)],
          ['Completed points', availabilityLabel(model.sprint.completedPoints)],
        ]
      : [],
  );

  const raid = sectionSlide(pres, 'RAID');
  raid.addText('RAID is not part of this prototype release.', {
    x: 0.5,
    y: 1.3,
    w: 9,
    h: 0.8,
    fontSize: 14,
    fontFace: TITLE_FONT,
  });

  const output = await pres.write({ outputType: 'nodebuffer' });
  return output as Buffer;
};
