// Light/dark theme: the toggle, the saved preference and the pre-paint script.
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from "@/components/theme/theme";

const html = () => document.documentElement;

/** Mimics a fresh page load: the server sends data-theme="light", then the inline script runs. */
function loadPage() {
  html().setAttribute("data-theme", "light");
  new Function(THEME_INIT_SCRIPT)();
}

beforeEach(() => {
  localStorage.clear();
  html().setAttribute("data-theme", "light");
});

describe("theme", () => {
  it("first-time visitors get light mode", () => {
    loadPage();
    expect(html().getAttribute("data-theme")).toBe("light");
  });

  it("the pre-paint script restores a saved dark choice", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    loadPage();
    expect(html().getAttribute("data-theme")).toBe("dark");
  });

  it("the pre-paint script ignores a broken saved value", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "purple");
    loadPage();
    expect(html().getAttribute("data-theme")).toBe("light");
  });

  it("clicking the toggle switches theme without a reload and saves it", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    const button = screen.getByRole("button", { name: "Dark mode" });
    expect(button).toHaveAttribute("aria-pressed", "false");

    await user.click(button);
    expect(html().getAttribute("data-theme")).toBe("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(button).toHaveAttribute("aria-pressed", "true");

    await user.click(button);
    expect(html().getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("works from the keyboard (Tab, then Enter or Space)", async () => {
    const user = userEvent.setup();
    render(<ThemeToggle />);
    await user.tab();
    expect(screen.getByRole("button", { name: "Dark mode" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(html().getAttribute("data-theme")).toBe("dark");
    await user.keyboard(" ");
    expect(html().getAttribute("data-theme")).toBe("light");
  });

  it("shows the saved theme after a refresh", async () => {
    localStorage.setItem(THEME_STORAGE_KEY, "dark");
    loadPage();
    render(<ThemeToggle />);
    // MutationObserver callbacks are async; let them flush.
    await act(async () => {});
    expect(screen.getByRole("button", { name: "Dark mode" })).toHaveAttribute("aria-pressed", "true");
  });
});
