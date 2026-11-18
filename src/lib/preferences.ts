import { useCallback, useEffect, useState } from "react";
import { DEFAULT_MODEL, isModelKey, type ModelKey } from "./ml/models-meta";

// Browser-only preferences (active model, theme), kept in localStorage.
const MODEL_KEY = "spamguard.activeModel";
const THEME_KEY = "spamguard.theme";
export type Theme = "dark" | "light";
const EVENT = "spamguard:prefs";

function read<T>(key: string, fallback: T, guard: (v: unknown) => v is T): T {
  if (typeof window === "undefined") return fallback;
  const v = window.localStorage.getItem(key);
  return guard(v) ? v : fallback;
}

const isTheme = (v: unknown): v is Theme => v === "dark" || v === "light";

function usePref<T>(key: string, fallback: T, guard: (v: unknown) => v is T) {
  const [value, setValue] = useState<T>(fallback);
  useEffect(() => {
    const sync = () => setValue(read(key, fallback, guard));
    sync();
    window.addEventListener(EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVENT, sync);
      window.removeEventListener("storage", sync);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const update = useCallback(
    (v: T) => {
      window.localStorage.setItem(key, String(v));
      window.dispatchEvent(new Event(EVENT));
    },
    [key],
  );
  return [value, update] as const;
}

export function useActiveModel() {
  return usePref<ModelKey>(MODEL_KEY, DEFAULT_MODEL, isModelKey);
}

export function useTheme() {
  const [theme, setTheme] = usePref<Theme>(THEME_KEY, "dark", isTheme);
  useEffect(() => {
    document.documentElement.classList.toggle("light", theme === "light");
  }, [theme]);
  return [theme, setTheme] as const;
}

/** Inline script for <head>: applies the saved theme before first paint. */
export const THEME_BOOT_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.classList.add("light")}catch(e){}`;
