import type { ReportModel } from './model.js';

// Narrative is built only from values in the report model. It never states a number that is not
// in the model, and an unavailable value is described as unavailable, never as zero.

type Value = number | null | undefined;

const describe = (label: string, value: Value, unit = ''): string =>
  value === null || value === undefined ? `${label}: unavailable` : `${label}: ${value}${unit}`;

export const buildNarrative = (model: ReportModel): string[] => {
  const lines: string[] = [];
  const incidents = model.incidents.current;
  if (incidents) {
    const reported = incidents.reported.status === 'available' ? incidents.reported.value : null;
    const fixed = incidents.fixed.status === 'available' ? incidents.fixed.value : null;
    lines.push(
      `Incidents reported in the current window: ${describe('reported', reported)}; fixed: ${describe('fixed', fixed)}.`,
    );
  } else {
    lines.push('Incident metrics are unavailable for the current window.');
  }

  const sla = model.sla.current;
  if (sla && sla.compliancePercent.status === 'available') {
    lines.push(`SLA compliance is ${sla.compliancePercent.value}%.`);
  } else {
    lines.push('SLA compliance is unavailable: no completed measurements in the window.');
  }

  if (model.sprint) {
    lines.push('Sprint metrics are included in the metrics appendix.');
  } else {
    lines.push('Sprint metrics are unavailable for this run.');
  }

  if (model.breaches.length > 0) {
    lines.push(`${model.breaches.length} SLA breach(es) are listed for follow-up.`);
  }

  if (model.commentary.highlights.length > 0) {
    lines.push(`Manager highlights: ${model.commentary.highlights.join('; ')}.`);
  }
  return lines;
};
