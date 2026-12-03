"use client";

import { useLayoutEffect } from "react";

const KEY = "cropptech-customer-theme";

export default function CustomerThemeProvider({ children }) {
  useLayoutEffect(() => {
    let preference = "light";
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === "light" || saved === "dark") preference = saved;
      else if (saved === "system") localStorage.setItem(KEY, "light");
    } catch {}

    const apply = (value) => {
      const theme = value === "dark" ? "dark" : "light";
      document.documentElement.dataset.customerTheme = theme;
      document.documentElement.dataset.customerThemePreference = theme;
    };
    apply(preference);

    const onPreference = (event) => apply(event.detail);
    const onStorage = (event) => {
      if (event.key === KEY) apply(event.newValue);
    };
    window.addEventListener("cropptech-customer-theme-change", onPreference);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("cropptech-customer-theme-change", onPreference);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  return children;
}
