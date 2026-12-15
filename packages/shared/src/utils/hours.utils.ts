import { CATALOG_STATUSES, CatalogStatus } from '../models/catalog.types';
import {
  DatedExceptionDTO,
  HoursMode,
  OpeningStatusDTO,
  OpeningStatusSource,
  TimeIntervalDTO,
  Weekday,
  WEEKDAYS,
  WeekdayScheduleDTO,
} from '../models/hours.dto';

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const SHORT_WEEKDAY_MAP: Record<string, Weekday> = {
  Mon: 'MON',
  Tue: 'TUE',
  Wed: 'WED',
  Thu: 'THU',
  Fri: 'FRI',
  Sat: 'SAT',
  Sun: 'SUN',
};

export function parseTimeMinutes(value: string): number | null {
  const match = TIME_PATTERN.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidLocalDateString(value: string): boolean {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function validateIntervalList(
  intervals: TimeIntervalDTO[],
  contextLabel: string,
): { errors: string[]; spans: Array<{ start: number; end: number; normalized: TimeIntervalDTO }> } {
  const errors: string[] = [];
  const spans: Array<{ start: number; end: number; normalized: TimeIntervalDTO }> = [];

  for (const item of intervals) {
    const openMin = parseTimeMinutes(item.open);
    const closeMin = parseTimeMinutes(item.close);
    if (openMin === null || closeMin === null) {
      errors.push(`${contextLabel}: time must use HH:mm 24-hour format`);
      continue;
    }

    const endsNextDay = Boolean(item.endsNextDay);
    if (!endsNextDay && closeMin <= openMin) {
      errors.push(
        `${contextLabel}: close "${item.close}" must be after open "${item.open}" unless endsNextDay is true`,
      );
      continue;
    }
    if (endsNextDay && closeMin >= openMin) {
      errors.push(
        `${contextLabel}: overnight interval "${item.open}-${item.close}" must close earlier in the day than it opens`,
      );
      continue;
    }

    spans.push({
      start: openMin,
      end: endsNextDay ? 1440 + closeMin : closeMin,
      normalized: {
        open: item.open.trim(),
        close: item.close.trim(),
        ...(endsNextDay ? { endsNextDay: true } : {}),
      },
    });
  }

  spans.sort((a, b) => a.start - b.start);
  for (let i = 1; i < spans.length; i++) {
    if (spans[i].start < spans[i - 1].end) {
      errors.push(`${contextLabel}: overlapping intervals detected`);
      break;
    }
  }

  return { errors, spans };
}

export function validateWeeklySchedule(schedule: WeekdayScheduleDTO[]): string[] {
  const errors: string[] = [];
  const seenDays = new Set<Weekday>();
  const daySpans = new Map<Weekday, Array<{ start: number; end: number }>>();

  for (const entry of schedule) {
    if (!WEEKDAYS.includes(entry.day)) {
      errors.push(`Invalid weekday "${String(entry.day)}"`);
      continue;
    }
    if (seenDays.has(entry.day)) {
      errors.push(`Duplicate schedule entry for ${entry.day}`);
      continue;
    }
    seenDays.add(entry.day);

    if (entry.isClosed) {
      if (entry.intervals && entry.intervals.length > 0) {
        errors.push(`${entry.day}: closed day cannot define open intervals`);
      }
      daySpans.set(entry.day, []);
      continue;
    }

    if (!Array.isArray(entry.intervals) || entry.intervals.length === 0) {
      errors.push(`${entry.day}: open day must define at least one interval or set isClosed`);
      continue;
    }

    const { errors: itemErrors, spans } = validateIntervalList(entry.intervals, entry.day);
    errors.push(...itemErrors);
    daySpans.set(
      entry.day,
      spans.map((s) => ({ start: s.start, end: s.end })),
    );
  }

  // Check overnight spillover from day D into day D+1.
  for (let i = 0; i < WEEKDAYS.length; i++) {
    const today = WEEKDAYS[i];
    const tomorrow = WEEKDAYS[(i + 1) % WEEKDAYS.length];
    const todaySpans = daySpans.get(today) ?? [];
    const tomorrowSpans = daySpans.get(tomorrow) ?? [];

    for (const span of todaySpans) {
      if (span.end > 1440) {
        const spilloverEnd = span.end - 1440;
        if (tomorrowSpans.some((nextSpan) => nextSpan.start < spilloverEnd)) {
          errors.push(
            `${today} overnight interval overlaps with ${tomorrow} schedule`,
          );
        }
      }
    }
  }

  return errors;
}

export function validateDatedExceptions(exceptions: DatedExceptionDTO[]): string[] {
  const errors: string[] = [];
  const seenDates = new Set<string>();

  for (const ex of exceptions) {
    const dateStr = typeof ex.date === 'string' ? ex.date.trim() : '';
    if (!isValidLocalDateString(dateStr)) {
      errors.push(`Invalid exception date "${String(ex.date)}" (expected YYYY-MM-DD)`);
      continue;
    }
    if (seenDates.has(dateStr)) {
      errors.push(`Duplicate exception entry for date ${dateStr}`);
      continue;
    }
    seenDates.add(dateStr);

    if (ex.isClosed) {
      if (ex.intervals && ex.intervals.length > 0) {
        errors.push(`${dateStr}: closed exception cannot define open intervals`);
      }
      continue;
    }

    if (!Array.isArray(ex.intervals) || ex.intervals.length === 0) {
      errors.push(`${dateStr}: open exception must define intervals or set isClosed`);
      continue;
    }

    const { errors: itemErrors } = validateIntervalList(ex.intervals, dateStr);
    errors.push(...itemErrors);
  }

  return errors;
}

function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getPreviousWeekday(day: Weekday): Weekday {
  const idx = WEEKDAYS.indexOf(day);
  return WEEKDAYS[(idx + WEEKDAYS.length - 1) % WEEKDAYS.length];
}

export function getLocalDateParts(
  now: Date,
  timezone: string,
): { localDate: string; prevDate: string; weekday: Weekday; prevWeekday: Weekday; localTime: string; minutes: number } {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';

  const year = get('year');
  const month = get('month');
  const dayNum = get('day');
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  const weekday = SHORT_WEEKDAY_MAP[get('weekday')] ?? 'MON';
  const localDate = `${year}-${month}-${dayNum}`;
  const prevDate = shiftDateString(localDate, -1);
  const prevWeekday = getPreviousWeekday(weekday);
  const localTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  return {
    localDate,
    prevDate,
    weekday,
    prevWeekday,
    localTime,
    minutes: hour * 60 + minute,
  };
}

interface ResolvedDaySchedule {
  source: OpeningStatusSource;
  isClosed: boolean;
  intervals: TimeIntervalDTO[];
  reason?: string;
}

function resolveDaySchedule(params: {
  dateStr: string;
  weekday: Weekday;
  hoursMode?: HoursMode;
  outletWeeklyHours?: WeekdayScheduleDTO[];
  outletExceptions?: DatedExceptionDTO[];
  mallWeeklyHours?: WeekdayScheduleDTO[];
  mallExceptions?: DatedExceptionDTO[];
}): ResolvedDaySchedule | null {
  const outletEx = params.outletExceptions?.find((e) => e.date === params.dateStr);
  if (outletEx) {
    return {
      source: 'OUTLET_EXCEPTION',
      isClosed: Boolean(outletEx.isClosed),
      intervals: outletEx.intervals ?? [],
      reason: outletEx.reason,
    };
  }

  const mallEx = params.mallExceptions?.find((e) => e.date === params.dateStr);
  if (mallEx) {
    return {
      source: 'MALL_EXCEPTION',
      isClosed: Boolean(mallEx.isClosed),
      intervals: mallEx.intervals ?? [],
      reason: mallEx.reason,
    };
  }

  if (params.hoursMode === 'OVERRIDE') {
    const outletDay = params.outletWeeklyHours?.find((w) => w.day === params.weekday);
    if (outletDay) {
      return {
        source: 'OUTLET_OVERRIDE',
        isClosed: Boolean(outletDay.isClosed),
        intervals: outletDay.intervals ?? [],
      };
    }
  }

  const mallDay = params.mallWeeklyHours?.find((w) => w.day === params.weekday);
  if (mallDay) {
    return {
      source: 'MALL_SCHEDULE',
      isClosed: Boolean(mallDay.isClosed),
      intervals: mallDay.intervals ?? [],
    };
  }

  return null;
}

/**
 * Evaluate current open/closed/unknown status using the precedence rules in doc/database.md:
 * 1. Closure status (entity or parent mall)
 * 2. Outlet dated exception
 * 3. Mall dated exception
 * 4. Outlet weekday override (when hoursMode === 'OVERRIDE')
 * 5. Inherited mall weekday schedule
 * Unknown hours never infer open or closed status.
 */
export function evaluateOpeningStatus(input: {
  now?: Date;
  timezone?: string;
  entityStatus?: CatalogStatus;
  mallStatus?: CatalogStatus;
  closureReason?: string;
  hoursMode?: HoursMode;
  outletWeeklyHours?: WeekdayScheduleDTO[];
  outletExceptions?: DatedExceptionDTO[];
  mallWeeklyHours?: WeekdayScheduleDTO[];
  mallExceptions?: DatedExceptionDTO[];
}): OpeningStatusDTO {
  const now = input.now ?? new Date();
  const timezone = input.timezone || 'Asia/Kolkata';
  const local = getLocalDateParts(now, timezone);

  if (
    input.entityStatus === CATALOG_STATUSES.PERMANENTLY_CLOSED ||
    input.entityStatus === CATALOG_STATUSES.ARCHIVED ||
    input.entityStatus === CATALOG_STATUSES.DRAFT ||
    input.mallStatus === CATALOG_STATUSES.PERMANENTLY_CLOSED ||
    input.mallStatus === CATALOG_STATUSES.ARCHIVED ||
    input.mallStatus === CATALOG_STATUSES.DRAFT
  ) {
    return {
      status: 'PERMANENTLY_CLOSED',
      isOpen: false,
      label: 'Permanently closed',
      source: 'CLOSURE_STATUS',
      timezone,
      localDate: local.localDate,
      localTime: local.localTime,
      ...(input.closureReason ? { reason: input.closureReason } : {}),
    };
  }

  if (
    input.entityStatus === CATALOG_STATUSES.TEMPORARILY_CLOSED ||
    input.mallStatus === CATALOG_STATUSES.TEMPORARILY_CLOSED
  ) {
    return {
      status: 'TEMPORARILY_CLOSED',
      isOpen: false,
      label: 'Temporarily closed',
      source: 'CLOSURE_STATUS',
      timezone,
      localDate: local.localDate,
      localTime: local.localTime,
      ...(input.closureReason ? { reason: input.closureReason } : {}),
    };
  }

  const todaySchedule = resolveDaySchedule({
    dateStr: local.localDate,
    weekday: local.weekday,
    hoursMode: input.hoursMode,
    outletWeeklyHours: input.outletWeeklyHours,
    outletExceptions: input.outletExceptions,
    mallWeeklyHours: input.mallWeeklyHours,
    mallExceptions: input.mallExceptions,
  });

  const yesterdaySchedule = resolveDaySchedule({
    dateStr: local.prevDate,
    weekday: local.prevWeekday,
    hoursMode: input.hoursMode,
    outletWeeklyHours: input.outletWeeklyHours,
    outletExceptions: input.outletExceptions,
    mallWeeklyHours: input.mallWeeklyHours,
    mallExceptions: input.mallExceptions,
  });

  // Check active interval starting today (inclusive start, exclusive end).
  if (todaySchedule && !todaySchedule.isClosed) {
    for (const interval of todaySchedule.intervals) {
      const openMin = parseTimeMinutes(interval.open);
      const closeMin = parseTimeMinutes(interval.close);
      if (openMin === null || closeMin === null) continue;
      const effectiveEnd = interval.endsNextDay ? 1440 + closeMin : closeMin;
      if (local.minutes >= openMin && local.minutes < effectiveEnd) {
        return {
          status: 'OPEN',
          isOpen: true,
          label: 'Open now',
          source: todaySchedule.source,
          timezone,
          localDate: local.localDate,
          localTime: local.localTime,
          intervals: todaySchedule.intervals,
          ...(todaySchedule.reason ? { reason: todaySchedule.reason } : {}),
        };
      }
    }
  }

  // Check overnight spillover from yesterday's schedule.
  if (yesterdaySchedule && !yesterdaySchedule.isClosed) {
    for (const interval of yesterdaySchedule.intervals) {
      if (!interval.endsNextDay) continue;
      const closeMin = parseTimeMinutes(interval.close);
      if (closeMin === null) continue;
      if (local.minutes < closeMin) {
        return {
          status: 'OPEN',
          isOpen: true,
          label: 'Open now',
          source: yesterdaySchedule.source,
          timezone,
          localDate: local.localDate,
          localTime: local.localTime,
          intervals: yesterdaySchedule.intervals,
          ...(yesterdaySchedule.reason ? { reason: yesterdaySchedule.reason } : {}),
        };
      }
    }
  }

  if (todaySchedule) {
    return {
      status: 'CLOSED',
      isOpen: false,
      label: 'Closed',
      source: todaySchedule.source,
      timezone,
      localDate: local.localDate,
      localTime: local.localTime,
      intervals: todaySchedule.intervals,
      ...(todaySchedule.reason ? { reason: todaySchedule.reason } : {}),
    };
  }

  return {
    status: 'UNKNOWN',
    isOpen: null,
    label: 'Hours unavailable',
    source: 'UNKNOWN',
    timezone,
    localDate: local.localDate,
    localTime: local.localTime,
  };
}

export function formatScheduleIntervals(
  daySchedule: Pick<WeekdayScheduleDTO, 'isClosed' | 'intervals'>,
): string {
  if (daySchedule.isClosed || !daySchedule.intervals || daySchedule.intervals.length === 0) {
    return 'Closed';
  }
  return daySchedule.intervals
    .map((i) => `${i.open}–${i.close}${i.endsNextDay ? ' (+1d)' : ''}`)
    .join(', ');
}

export function formatScheduleException(ex: DatedExceptionDTO): string {
  const intervals = ex.intervals ?? [];
  if (ex.isClosed || intervals.length === 0) {
    return ex.reason ? `${ex.reason} · Closed` : 'Closed';
  }
  const hrs = intervals.map((i) => `${i.open}–${i.close}`).join(', ');
  return ex.reason ? `${ex.reason} · ${hrs}` : hrs;
}

export function formatOpeningStatusLabel(
  openingStatus?: OpeningStatusDTO,
  entityStatus?: CatalogStatus,
  mallStatus?: CatalogStatus,
): string {
  if (
    entityStatus === CATALOG_STATUSES.PERMANENTLY_CLOSED ||
    mallStatus === CATALOG_STATUSES.PERMANENTLY_CLOSED ||
    openingStatus?.status === 'PERMANENTLY_CLOSED'
  ) {
    return 'Permanently closed';
  }
  if (
    entityStatus === CATALOG_STATUSES.TEMPORARILY_CLOSED ||
    mallStatus === CATALOG_STATUSES.TEMPORARILY_CLOSED ||
    openingStatus?.status === 'TEMPORARILY_CLOSED'
  ) {
    return 'Temporarily closed';
  }
  if (openingStatus?.status === 'OPEN') return 'Open now';
  if (openingStatus?.status === 'CLOSED') return 'Closed';
  return 'Hours unavailable';
}

export interface EffectiveWeekdayScheduleDTO extends WeekdayScheduleDTO {
  source: 'OUTLET_OVERRIDE' | 'MALL_SCHEDULE';
}

/**
 * Merge outlet overrides with inherited mall weekly hours in canonical MON..SUN order
 * matching resolveDaySchedule precedence.
 */
export function mergeEffectiveWeeklySchedule(
  hoursMode?: HoursMode,
  outletWeeklyHours?: WeekdayScheduleDTO[],
  mallWeeklyHours?: WeekdayScheduleDTO[],
): EffectiveWeekdayScheduleDTO[] {
  const outletByDay = new Map<Weekday, WeekdayScheduleDTO>();
  if (hoursMode === 'OVERRIDE') {
    for (const row of outletWeeklyHours ?? []) {
      outletByDay.set(row.day, row);
    }
  }
  const mallByDay = new Map<Weekday, WeekdayScheduleDTO>();
  for (const row of mallWeeklyHours ?? []) {
    mallByDay.set(row.day, row);
  }
  const fallbackOutletByDay = new Map<Weekday, WeekdayScheduleDTO>();
  for (const row of outletWeeklyHours ?? []) {
    fallbackOutletByDay.set(row.day, row);
  }

  const out: EffectiveWeekdayScheduleDTO[] = [];
  for (const day of WEEKDAYS) {
    const overrideRow = outletByDay.get(day);
    if (overrideRow) {
      out.push({ ...overrideRow, source: 'OUTLET_OVERRIDE' });
      continue;
    }
    const mallRow = mallByDay.get(day);
    if (mallRow) {
      out.push({ ...mallRow, source: 'MALL_SCHEDULE' });
      continue;
    }
    const localRow = fallbackOutletByDay.get(day);
    if (localRow) {
      out.push({ ...localRow, source: 'OUTLET_OVERRIDE' });
    }
  }
  return out;
}

export interface EffectiveExceptionDTO extends DatedExceptionDTO {
  source: 'OUTLET_EXCEPTION' | 'MALL_EXCEPTION';
}

export function mergeEffectiveExceptions(
  outletExceptions?: DatedExceptionDTO[],
  mallExceptions?: DatedExceptionDTO[],
): EffectiveExceptionDTO[] {
  const byDate = new Map<string, EffectiveExceptionDTO>();
  for (const ex of mallExceptions ?? []) {
    byDate.set(ex.date, { ...ex, source: 'MALL_EXCEPTION' });
  }
  for (const ex of outletExceptions ?? []) {
    byDate.set(ex.date, { ...ex, source: 'OUTLET_EXCEPTION' });
  }
  return Array.from(byDate.values()).sort((a, b) => a.date.localeCompare(b.date));
}
