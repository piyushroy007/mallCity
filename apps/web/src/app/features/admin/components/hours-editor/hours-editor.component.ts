import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import {
  DatedExceptionDTO,
  HoursMode,
  validateDatedExceptions,
  validateWeeklySchedule,
  WEEKDAYS,
  Weekday,
  WeekdayScheduleDTO,
} from '@mallcity/shared';

interface EditableDayRow {
  day: Weekday;
  isClosed: boolean;
  open: string;
  close: string;
}

@Component({
  selector: 'app-hours-editor',
  templateUrl: './hours-editor.component.html',
  styleUrls: ['./hours-editor.component.scss'],
})
export class HoursEditorComponent implements OnChanges {
  @Input() modeEnabled = false;
  @Input() hoursMode: HoursMode = 'INHERIT';
  @Input() openingHours: WeekdayScheduleDTO[] = [];
  @Input() exceptions: DatedExceptionDTO[] = [];

  @Output() hoursModeChange = new EventEmitter<HoursMode>();
  @Output() openingHoursChange = new EventEmitter<WeekdayScheduleDTO[]>();
  @Output() exceptionsChange = new EventEmitter<DatedExceptionDTO[]>();

  dayRows: EditableDayRow[] = [];
  editableExceptions: DatedExceptionDTO[] = [];
  validationErrors: string[] = [];

  ngOnChanges(): void {
    this.syncFromInputs();
  }

  private syncFromInputs(): void {
    const byDay = new Map<Weekday, WeekdayScheduleDTO>();
    for (const entry of this.openingHours || []) {
      byDay.set(entry.day, entry);
    }

    this.dayRows = WEEKDAYS.map((day) => {
      const existing = byDay.get(day);
      const firstInterval = existing?.intervals?.[0];
      return {
        day,
        isClosed: Boolean(existing?.isClosed),
        open: firstInterval?.open || '',
        close: firstInterval?.close || '',
      };
    });

    this.editableExceptions = (this.exceptions || []).map((ex) => ({
      date: ex.date,
      isClosed: Boolean(ex.isClosed),
      reason: ex.reason || '',
      intervals: ex.intervals?.map((i) => ({ ...i })) || [],
    }));
    this.recomputeErrors();
  }

  setMode(mode: HoursMode): void {
    this.hoursMode = mode;
    this.hoursModeChange.emit(mode);
    if (mode === 'INHERIT') {
      this.dayRows = WEEKDAYS.map((day) => ({ day, isClosed: false, open: '', close: '' }));
      this.emitSchedule();
    }
  }

  applyStandardHours(): void {
    if (this.modeEnabled && this.hoursMode !== 'OVERRIDE') {
      this.hoursMode = 'OVERRIDE';
      this.hoursModeChange.emit('OVERRIDE');
    }
    this.dayRows = WEEKDAYS.map((day) => ({
      day,
      isClosed: false,
      open: '10:00',
      close: '22:00',
    }));
    this.emitSchedule();
  }

  clearWeeklyHours(): void {
    this.dayRows = WEEKDAYS.map((day) => ({
      day,
      isClosed: false,
      open: '',
      close: '',
    }));
    this.emitSchedule();
  }

  onDayChanged(): void {
    this.emitSchedule();
  }

  addException(): void {
    this.editableExceptions = [
      ...this.editableExceptions,
      {
        date: '2026-10-02',
        isClosed: true,
        reason: '',
        intervals: [],
      },
    ];
    this.emitExceptions();
  }

  removeException(index: number): void {
    this.editableExceptions = this.editableExceptions.filter((_, i) => i !== index);
    this.emitExceptions();
  }

  onExceptionTimeEvent(ex: DatedExceptionDTO, field: 'open' | 'close', event: Event): void {
    const input = event.target as HTMLInputElement | null;
    if (!input) return;
    const first = ex.intervals?.[0] || { open: '10:00', close: '22:00' };
    first[field] = input.value;
    ex.intervals = [first];
    this.emitExceptions();
  }

  emitExceptions(): void {
    const clean = this.editableExceptions
      .filter((e) => Boolean(e.date))
      .map((e) => ({
        date: e.date,
        isClosed: Boolean(e.isClosed),
        ...(e.reason?.trim() ? { reason: e.reason.trim() } : {}),
        ...(e.isClosed ? {} : { intervals: e.intervals?.length ? e.intervals : [{ open: '10:00', close: '22:00' }] }),
      }));
    this.recomputeErrors(undefined, clean);
    this.exceptionsChange.emit(clean);
  }

  private emitSchedule(): void {
    const built: WeekdayScheduleDTO[] = [];
    for (const row of this.dayRows) {
      if (row.isClosed) {
        built.push({ day: row.day, isClosed: true, intervals: [] });
      } else if (row.open && row.close) {
        built.push({
          day: row.day,
          isClosed: false,
          intervals: [{ open: row.open, close: row.close }],
        });
      }
    }
    this.recomputeErrors(built, undefined);
    this.openingHoursChange.emit(built);
  }

  private recomputeErrors(
    scheduleOverride?: WeekdayScheduleDTO[],
    exceptionsOverride?: DatedExceptionDTO[],
  ): void {
    const schedule =
      scheduleOverride ??
      this.dayRows
        .filter((r) => r.isClosed || (r.open && r.close))
        .map((r) => ({
          day: r.day,
          isClosed: r.isClosed,
          intervals: r.isClosed ? [] : [{ open: r.open, close: r.close }],
        }));
    const exceptions = exceptionsOverride ?? this.editableExceptions;
    this.validationErrors = [
      ...validateWeeklySchedule(schedule),
      ...validateDatedExceptions(exceptions),
    ];
  }
}
