// Reporting windows follow the spec: Monday 00:00 IST through the earlier of Friday 18:00 IST
// and asOf, inclusive at both ends. Asia/Kolkata is UTC+05:30 with no daylight saving time,
// so the offset is fixed and no time-zone database is needed.
const IST_OFFSET_MINUTES = 330;
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export interface ReportingWindow {
  start: Date;
  end: Date;
  previousStart: Date;
  previousEnd: Date;
}

export class InvalidAsOfError extends Error {
  constructor(reason: string) {
    super(`asOf ${reason}`);
    this.name = 'InvalidAsOfError';
  }
}

const OFFSET_PATTERN = /(Z|[+-]\d{2}:\d{2})$/;

export const parseAsOf = (value: string, now: Date): Date => {
  if (!OFFSET_PATTERN.test(value)) {
    throw new InvalidAsOfError('must include an explicit UTC offset');
  }
  const instant = new Date(value);
  if (Number.isNaN(instant.getTime())) {
    throw new InvalidAsOfError('is not a valid ISO 8601 timestamp');
  }
  if (instant.getTime() > now.getTime()) {
    throw new InvalidAsOfError('must not be in the future');
  }
  return instant;
};

// Monday 00:00 IST for the week that contains the instant.
const startOfIstWeek = (instant: Date): Date => {
  const istWallClock = new Date(instant.getTime() + IST_OFFSET_MINUTES * MINUTE_MS);
  const day = istWallClock.getUTCDay();
  const daysSinceMonday = (day + 6) % 7;
  const midnightUtc = Date.UTC(
    istWallClock.getUTCFullYear(),
    istWallClock.getUTCMonth(),
    istWallClock.getUTCDate() - daysSinceMonday,
  );
  return new Date(midnightUtc - IST_OFFSET_MINUTES * MINUTE_MS);
};

const fridayReportingCutoff = (weekStart: Date): Date =>
  new Date(weekStart.getTime() + 4 * DAY_MS + 18 * 60 * MINUTE_MS);

export const computeReportingWindow = (asOf: Date): ReportingWindow => {
  const weekStart = startOfIstWeek(asOf);
  const cutoff = fridayReportingCutoff(weekStart);
  const end = asOf.getTime() < cutoff.getTime() ? asOf : cutoff;
  return {
    start: weekStart,
    end,
    previousStart: new Date(weekStart.getTime() - 7 * DAY_MS),
    previousEnd: new Date(end.getTime() - 7 * DAY_MS),
  };
};
