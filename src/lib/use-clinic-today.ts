import { useCallback, useSyncExternalStore } from "react";
import { todayInTimeZone } from "./datetime";

/** How often the date is re-read, so a page left open past midnight moves to the new day. */
const CHECK_EVERY_MS = 60_000;

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, CHECK_EVERY_MS);
  return () => clearInterval(timer);
}

/**
 * Today's date (YYYY-MM-DD) at the clinic, or `null` while rendering on the server.
 *
 * Pages are pre-rendered on the server (often at build time), when "today" is
 * unknown or out of date. Returning null there, and the real date only in the
 * browser, keeps the server HTML and the first browser render identical
 * (no hydration mismatch); React then re-renders with the real date.
 */
export function useClinicToday(timeZone: string): string | null {
  const getSnapshot = useCallback(() => todayInTimeZone(timeZone), [timeZone]);
  return useSyncExternalStore(subscribe, getSnapshot, () => null);
}
