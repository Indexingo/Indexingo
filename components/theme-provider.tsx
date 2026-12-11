"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from "react";

type Theme = "light" | "dark";
type ThemeContextValue = { theme: Theme; toggleTheme: () => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.classList.toggle("theme-dark", theme === "dark");
  root.dataset.theme = theme;
  if (document.body) {
    document.body.classList.toggle("theme-dark", theme === "dark");
    document.body.dataset.theme = theme;
  }
  try { window.localStorage.setItem("indexingo-theme", theme); } catch { /* Storage is optional. */ }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    let saved: Theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    try {
      const stored = window.localStorage.getItem("indexingo-theme");
      if (stored === "dark" || stored === "light") saved = stored;
    } catch { /* Use the theme bootstrapped in the document. */ }
    setTheme(saved);
    applyTheme(saved);
    setReady(true);
  }, []);

  useLayoutEffect(() => {
    if (ready) applyTheme(theme);
  }, [theme, ready]);

  const toggleTheme = useCallback(() => setTheme((current) => current === "light" ? "dark" : "light"), []);
  const value = useMemo(() => ({ theme, toggleTheme }), [theme, toggleTheme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("useTheme must be used inside ThemeProvider");
  return value;
}
