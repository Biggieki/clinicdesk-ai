import type { ClinicSettings } from "@/lib/tenant/current-clinic";

/**
 * Date and time helpers shared by every module.
 *
 * Two kinds of "date" exist, and mixing them up causes off-by-one-day bugs:
 *   * a CALENDAR DATE (date of birth, "1990-05-05") is the same everywhere, so
 *     it is formatted in UTC and never shifted by a time zone;
 *   * a MOMENT (registeredAt, an appointment start) happened at one instant.
 *     It is stored as an ISO 8601 UTC timestamp and displayed in the CLINIC's
 *     time zone.
 * Nothing here hard-codes a locale or time zone: clinic settings decide.
 *
 * Output is passed through normalizeSpaces() because different engines use
 * different space characters (e.g. U+202F before "PM"); the server and the
 * browser must produce identical text or React reports a hydration mismatch.
 */

type DateSettings = Pick<ClinicSettings, "locale" | "dateFormat">;
type ZoneSettings = Pick<ClinicSettings, "locale" | "timeZone">;

const normalizeSpaces = (text: string) => text.replace(/[\u202f\u00a0]/g, " ");

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function cached(key: string, create: () => Intl.DateTimeFormat): Intl.DateTimeFormat {
  let formatter = formatterCache.get(key);
  if (!formatter) {
    formatter = create();
    formatterCache.set(key, formatter);
  }
  return formatter;
}

function dateFormatter(locale: string, timeZone: string, dateStyle: ClinicSettings["dateFormat"]) {
  return cached(`d|${locale}|${timeZone}|${dateStyle}`, () => {
    try {
      return new Intl.DateTimeFormat(locale, { dateStyle, timeZone });
    } catch {
      // A mistyped locale or time zone in settings must not crash the page.
      return new Intl.DateTimeFormat("en-US", { dateStyle, timeZone: "UTC" });
    }
  });
}

function timeFormatter(locale: string, timeZone: string) {
  return cached(`t|${locale}|${timeZone}`, () => {
    try {
      return new Intl.DateTimeFormat(locale, { timeStyle: "short", timeZone });
    } catch {
      return new Intl.DateTimeFormat("en-US", { timeStyle: "short", timeZone: "UTC" });
    }
  });
}

/** Falls back to UTC when a time zone name is not recognised. */
function safeTimeZone(timeZone: string): string {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return timeZone;
  } catch {
    return "UTC";
  }
}

/** Formats a calendar date (YYYY-MM-DD), e.g. a date of birth. Time zone never shifts it. */
export function formatDate(calendarDate: string, settings: DateSettings): string {
  const date = new Date(`${calendarDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return calendarDate;
  return normalizeSpaces(dateFormatter(settings.locale, "UTC", settings.dateFormat).format(date));
}

/** Formats a moment (ISO UTC timestamp) as a date in the clinic's time zone. */
export function formatTimestamp(timestamp: string, settings: ClinicSettings): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return normalizeSpaces(
    dateFormatter(settings.locale, settings.timeZone, settings.dateFormat).format(date),
  );
}

/** Formats a moment as a time of day in the clinic's time zone, e.g. "10:30 AM" or "10:30". */
export function formatTime(timestamp: string, settings: ZoneSettings): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;
  return normalizeSpaces(timeFormatter(settings.locale, settings.timeZone).format(date));
}

/** A calendar date written out in full, e.g. "Wednesday, December 2, 2026" (en-US). */
export function formatLongDate(calendarDate: string, settings: Pick<ClinicSettings, "locale">): string {
  const date = new Date(`${calendarDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return calendarDate;
  const options: Intl.DateTimeFormatOptions = { timeZone: "UTC", weekday: "long", year: "numeric", month: "long", day: "numeric" };
  const formatter = cached(`l|${settings.locale}`, () => {
    try {
      return new Intl.DateTimeFormat(settings.locale, options);
    } catch {
      // A mistyped locale in settings must not crash the page.
      return new Intl.DateTimeFormat("en-US", options);
    }
  });
  return normalizeSpaces(formatter.format(date));
}

/** Today's calendar date (YYYY-MM-DD) as it is right now in the given time zone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeTimeZone(timeZone),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

// ---------------------------------------------------------------------------
// Wall-clock time  <->  UTC instant
//
// People think in wall-clock time ("10:30 on 1 December, at the clinic").
// The database stores an instant in UTC. These two functions convert between
// them for any IANA time zone, including zones with daylight saving time.
// ---------------------------------------------------------------------------

export interface WallTime {
  /** YYYY-MM-DD */
  date: string;
  /** HH:mm, 24-hour */
  time: string;
}

interface ZonedFields {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function zonedFields(utcMs: number, timeZone: string): ZonedFields {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  const hour = get("hour");
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: hour === 24 ? 0 : hour, // some engines print midnight as 24
    minute: get("minute"),
    second: get("second"),
  };
}

/** How far the time zone is ahead of UTC at that instant, in milliseconds. */
function offsetMs(utcMs: number, timeZone: string): number {
  const f = zonedFields(utcMs, timeZone);
  const wallAsUtc = Date.UTC(f.year, f.month - 1, f.day, f.hour, f.minute, f.second);
  return wallAsUtc - Math.floor(utcMs / 1000) * 1000;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** The wall-clock date and time at the clinic for a stored UTC instant. */
export function utcToZonedParts(timestamp: string, timeZone: string): WallTime | null {
  const ms = Date.parse(timestamp);
  if (Number.isNaN(ms)) return null;
  const f = zonedFields(ms, safeTimeZone(timeZone));
  return { date: `${f.year}-${pad(f.month)}-${pad(f.day)}`, time: `${pad(f.hour)}:${pad(f.minute)}` };
}

/**
 * Converts wall-clock time in `timeZone` to the UTC instant it refers to
 * (as an ISO string), or `null` when no such instant exists:
 *   * malformed or impossible input (e.g. 30 February);
 *   * a time skipped by a clock change (e.g. 02:30 on a spring-forward night).
 * A time that happens twice (autumn clock change) resolves to its first occurrence.
 */
export function zonedTimeToUtc(date: string, time: string, timeZone: string): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!d || !t) return null;

  const [year, month, day] = [Number(d[1]), Number(d[2]), Number(d[3])];
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null;
  }

  const zone = safeTimeZone(timeZone);
  const wallAsUtc = Date.UTC(year, month - 1, day, Number(t[1]), Number(t[2]));
  // The offset depends on the instant we're solving for, so refine once.
  let instant = wallAsUtc - offsetMs(wallAsUtc, zone);
  instant = wallAsUtc - offsetMs(instant, zone);

  // Round-trip: a time that fell into a clock-change gap won't read back the same.
  const back = utcToZonedParts(new Date(instant).toISOString(), zone);
  if (!back || back.date !== date || back.time !== time) return null;
  return new Date(instant).toISOString();
}

/** The calendar date `days` after `calendarDate` (YYYY-MM-DD; negative goes back). */
export function addDays(calendarDate: string, days: number): string {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(calendarDate);
  if (!d) throw new Error(`Not a calendar date: "${calendarDate}"`);
  const date = new Date(Date.UTC(Number(d[1]), Number(d[2]) - 1, Number(d[3]) + days));
  return date.toISOString().slice(0, 10);
}

/** The UTC timestamp `minutes` after `timestamp`. */
export function addMinutes(timestamp: string, minutes: number): string {
  return new Date(Date.parse(timestamp) + minutes * 60_000).toISOString();
}

/**
 * Formats a wall-clock time of day ("08:00", "17:30") for display, e.g.
 * "8:00 AM" in en-US or "08:00" in tr-TR. Used for working hours, which are
 * clock times at the clinic rather than moments, so no time zone applies.
 */
export function formatClockTime(clockTime: string, settings: Pick<ClinicSettings, "locale">): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(clockTime);
  if (!match) return clockTime;
  const date = new Date(Date.UTC(1970, 0, 1, Number(match[1]), Number(match[2])));
  return normalizeSpaces(timeFormatter(settings.locale, "UTC").format(date));
}
