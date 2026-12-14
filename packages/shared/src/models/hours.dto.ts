export const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const;

export type Weekday = (typeof WEEKDAYS)[number];

export type HoursMode = 'INHERIT' | 'OVERRIDE';

export interface TimeIntervalDTO {
  /** Local 24h start time in HH:mm format (inclusive). */
  open: string;
  /** Local 24h end time in HH:mm format (exclusive). */
  close: string;
  /** True when closing falls on the following local calendar day (e.g. 20:00 to 02:00). */
  endsNextDay?: boolean;
}

export interface WeekdayScheduleDTO {
  day: Weekday;
  isClosed?: boolean;
  intervals: TimeIntervalDTO[];
}

export interface DatedExceptionDTO {
  /** Local calendar date in YYYY-MM-DD format. */
  date: string;
  isClosed?: boolean;
  intervals?: TimeIntervalDTO[];
  reason?: string;
}

export type OpeningStatusLabel =
  | 'OPEN'
  | 'CLOSED'
  | 'TEMPORARILY_CLOSED'
  | 'PERMANENTLY_CLOSED'
  | 'UNKNOWN';

export type OpeningStatusSource =
  | 'CLOSURE_STATUS'
  | 'OUTLET_EXCEPTION'
  | 'MALL_EXCEPTION'
  | 'OUTLET_OVERRIDE'
  | 'MALL_SCHEDULE'
  | 'UNKNOWN';

export interface OpeningStatusDTO {
  status: OpeningStatusLabel;
  isOpen: boolean | null;
  label: string;
  source: OpeningStatusSource;
  timezone: string;
  localDate: string;
  localTime: string;
  intervals?: TimeIntervalDTO[];
  reason?: string;
}
