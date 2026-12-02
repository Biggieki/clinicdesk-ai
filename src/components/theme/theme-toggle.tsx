"use client";

import { useSyncExternalStore } from "react";
import { applyTheme, DEFAULT_THEME, readTheme, type Theme } from "./theme";

/** Re-renders the toggle whenever <html data-theme> changes (this tab or the pre-paint script). */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

// The server can't see localStorage, so it renders the default; React then
// switches to the real value right after hydration without a mismatch error.
const getServerTheme = (): Theme => DEFAULT_THEME;

/**
 * Sun/moon button in the top bar. It is a real <button>, so Tab focuses it
 * and Enter/Space toggle it. The visible icon is chosen by CSS from the
 * <html> attribute (see .theme-toggle in globals.css), so it is correct
 * even before this component hydrates.
 */
export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribe, readTheme, getServerTheme);
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      className="icon-button theme-toggle"
      onClick={() => applyTheme(isDark ? "light" : "dark")}
      aria-pressed={isDark}
      aria-label="Dark mode"
      title={isDark ? "Switch to light mode" : "Switch to dark mode"}
    >
      <svg className="theme-icon-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
      </svg>
      <svg className="theme-icon-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </svg>
    </button>
  );
}
