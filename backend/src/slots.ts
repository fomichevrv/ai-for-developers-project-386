/**
 * Slot grid of the booking window.
 *
 * The owner's timezone is Europe/Moscow, fixed at UTC+3 with no seasonal
 * shifts, so the grid is plain epoch arithmetic: calendar days, working
 * hours and ISO formatting all use the same constant offset.
 */

export const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

// Owner profile — the single one, set by these application constants:
// timezone, working hours and the booking window. The spec provides no
// settings interface, so nothing here is configurable at runtime.
const MOSCOW_OFFSET_MS = 3 * 60 * MS_PER_MINUTE;
const WORK_DAY_START_MINUTES = 9 * 60;
const WORK_DAY_END_MINUTES = 18 * 60;
/** The booking window: today plus 13 more days, inclusive. */
const BOOKING_WINDOW_DAYS = 14;

/** An interval already taken by a booking, as epoch milliseconds. */
export interface BusyInterval {
  startAt: number;
  endAt: number;
}

/**
 * True when the half-open interval [startAt, endAt) intersects any busy
 * interval. Touching ends is not an intersection: a booking may start
 * exactly when another one ends.
 */
export function overlapsAny(startAt: number, endAt: number, busy: BusyInterval[]): boolean {
  return busy.some((interval) => interval.startAt < endAt && startAt < interval.endAt);
}

/** Start of the Moscow calendar day that contains `epoch`. */
function moscowDayStart(epoch: number): number {
  return Math.floor((epoch + MOSCOW_OFFSET_MS) / MS_PER_DAY) * MS_PER_DAY - MOSCOW_OFFSET_MS;
}

/**
 * Slot starts of the booking window for an event type lasting `durationMinutes`.
 *
 * The window is today plus 13 more days, inclusive. Starts of each day go
 * from 09:00 with a step equal to the duration; a slot must end no later
 * than 18:00, and a slot ending exactly at 18:00 is kept. A start earlier
 * than `now` is dropped, as is a start overlapping any of `busy`
 * (half-open intervals; touching ends is allowed).
 */
export function freeSlotStarts(
  now: number,
  durationMinutes: number,
  busy: BusyInterval[],
): number[] {
  const duration = durationMinutes * MS_PER_MINUTE;
  const todayStart = moscowDayStart(now);

  const starts: number[] = [];
  for (let day = 0; day < BOOKING_WINDOW_DAYS; day += 1) {
    const dayStart = todayStart + day * MS_PER_DAY;
    const workStart = dayStart + WORK_DAY_START_MINUTES * MS_PER_MINUTE;
    const workEnd = dayStart + WORK_DAY_END_MINUTES * MS_PER_MINUTE;
    for (let start = workStart; start + duration <= workEnd; start += duration) {
      if (start < now) {
        continue;
      }
      if (!overlapsAny(start, start + duration, busy)) {
        starts.push(start);
      }
    }
  }
  return starts;
}

/** Formats an epoch as a Moscow wall-clock ISO 8601 instant, e.g. 2026-12-13T09:00:00+03:00. */
export function formatMoscowIso(epoch: number): string {
  const wall = new Date(epoch + MOSCOW_OFFSET_MS);
  const year = wall.getUTCFullYear();
  const month = String(wall.getUTCMonth() + 1).padStart(2, "0");
  const day = String(wall.getUTCDate()).padStart(2, "0");
  const hours = String(wall.getUTCHours()).padStart(2, "0");
  const minutes = String(wall.getUTCMinutes()).padStart(2, "0");
  const seconds = String(wall.getUTCSeconds()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}:${seconds}+03:00`;
}
