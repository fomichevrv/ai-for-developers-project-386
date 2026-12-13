const MONTHS_GENITIVE = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
];

const WEEKDAYS = [
  "воскресенье",
  "понедельник",
  "вторник",
  "среда",
  "четверг",
  "пятница",
  "суббота",
];

// The label is derived straight from the ISO date: the day is always the
// owner's calendar day, never converted to the viewer's zone.
export function dayLabel(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, date)).getUTCDay()] ?? "";
  const monthName = MONTHS_GENITIVE[month - 1] ?? "";
  return `${date} ${monthName}, ${weekday}`;
}

/** «2026-12-14T10:00:00+03:00» -> «2026-12-14»: the owner's calendar day. */
export function dayOf(iso: string): string {
  return iso.slice(0, 10);
}

/** «2026-12-14T10:00:00+03:00» -> «10:00»: the Moscow wall-clock time. */
export function timeLabel(iso: string): string {
  return iso.slice(11, 16);
}

/** «2026-12-14T10:00:00+03:00» -> «14 декабря, понедельник, 10:00». */
export function dateTimeLabel(iso: string): string {
  return `${dayLabel(dayOf(iso))}, ${timeLabel(iso)}`;
}
