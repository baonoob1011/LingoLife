import { useCallback, useEffect, useState } from "react";

export type PortalThemeMode = "dark" | "light";

const THEME_STORAGE_KEY = "lifelingo_admin_theme";

function readInitialTheme(): PortalThemeMode {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      return stored;
    }
  } catch {
    // Fallback to dark mode if localStorage is unavailable.
  }
  return "dark";
}

export function usePortalTheme() {
  const [theme, setTheme] = useState<PortalThemeMode>(readInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota or privacy restrictions.
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === "dark" ? "light" : "dark"));
  }, []);

  return { theme, setTheme, toggleTheme };
}
