/**
 * Light/dark theme helpers shared by the toggle and the pre-paint script.
 *
 * The theme lives in ONE place: the `data-theme` attribute on <html>.
 * CSS (src/app/theme.css) reads it, and the choice is saved in localStorage
 * so it survives a refresh. First-time visitors get light.
 */

export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "clinicdesk-theme";
export const DEFAULT_THEME: Theme = "light";

export function isTheme(value: unknown): value is Theme {
  return value === "light" || value === "dark";
}

/**
 * Runs inline in <head> before the page is painted, so a saved dark theme
 * never flashes light first. Kept tiny and dependency-free on purpose, and
 * wrapped in try/catch because localStorage can be blocked (private mode).
 */
export const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;

/** The theme currently shown (read from <html>). */
export function readTheme(): Theme {
  const value = document.documentElement.getAttribute("data-theme");
  return isTheme(value) ? value : DEFAULT_THEME;
}

/** Shows a theme right away and remembers it for next time. */
export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage blocked: the theme still switches, it just won't be remembered.
  }
}
