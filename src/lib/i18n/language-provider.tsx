"use client";

/* ---------------------------------------------------------------------------
 * Tiny, dependency-free i18n layer (English / Arabic).
 *
 * - The choice is stored in localStorage under `iv_lang` ('en' | 'ar').
 * - It is read through useSyncExternalStore with an 'en' server snapshot, so
 *   the server render and the hydration pass are always English (no hydration
 *   mismatch); the stored language is applied right after hydration.
 * - <html lang dir> is kept in sync on the client (`dir="rtl"` for Arabic).
 *
 * Only display text is translated. Stored values (deal stages, statuses, roles)
 * stay as they are in the database and are mapped to a label with `tEnum`.
 * ------------------------------------------------------------------------- */

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore } from "react";
import { dictionaries, type Lang, type TKey } from "./dictionaries";

export const LANG_STORAGE_KEY = "iv_lang";
const CHANGE_EVENT = "iv-lang-change";

type Vars = Record<string, string | number>;

/** Groups of stored enum values that have display labels in the dictionary. */
export type EnumGroup =
  | "stage"
  | "leadStatus"
  | "priority"
  | "taskStatus"
  | "role"
  | "activity"
  | "entity"
  | "projectStatus"
  | "month";

export interface I18n {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (lang: Lang) => void;
  toggleLang: () => void;
  /** Translate a dictionary key, filling `{name}` placeholders from `vars`. */
  t: (key: TKey, vars?: Vars) => string;
  /** Display label for a stored enum value (e.g. tEnum("stage", "closed_won")). */
  tEnum: (group: EnumGroup, value: string | null | undefined) => string;
  /** Translate a known English validation message coming from a zod schema. */
  tMsg: (message: string | undefined) => string | undefined;
}

// zod schemas are shared with the API routes and stay English; the form layer
// maps their messages to dictionary keys here.
const VALIDATION_KEYS: Record<string, TKey> = {
  "Name is required": "validation.nameRequired",
  "Full name is required": "validation.fullNameRequired",
  "Title is required": "validation.titleRequired",
  "Invalid email": "validation.invalidEmail",
  "Enter a valid email": "validation.enterValidEmail",
  "Password is required": "validation.passwordRequired",
  "Note body is required": "validation.noteRequired",
  Required: "validation.required",
};

function readStoredLang(): Lang {
  try {
    return window.localStorage.getItem(LANG_STORAGE_KEY) === "ar" ? "ar" : "en";
  } catch {
    return "en";
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === LANG_STORAGE_KEY) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function interpolate(template: string, vars?: Vars) {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in vars ? String(vars[name]) : match
  );
}

function humanize(value: string) {
  const text = value.replace(/_/g, " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function buildI18n(lang: Lang, setLang: (lang: Lang) => void): I18n {
  const dict = dictionaries[lang];
  const t = (key: TKey, vars?: Vars) => interpolate(dict[key] ?? dictionaries.en[key] ?? key, vars);
  return {
    lang,
    dir: lang === "ar" ? "rtl" : "ltr",
    setLang,
    toggleLang: () => setLang(lang === "ar" ? "en" : "ar"),
    t,
    tEnum: (group, value) => {
      if (!value) return "—";
      const key = `${group}.${value}` as TKey;
      return key in dict ? dict[key] : humanize(value);
    },
    tMsg: (message) => {
      if (!message) return message;
      const key = VALIDATION_KEYS[message];
      return key ? t(key) : message;
    },
  };
}

const I18nContext = createContext<I18n | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const lang = useSyncExternalStore<Lang>(subscribe, readStoredLang, () => "en");

  const setLang = useCallback((next: Lang) => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      /* storage unavailable (private mode) — the switch just won't persist */
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "ar" ? "rtl" : "ltr";
  }, [lang]);

  const value = useMemo(() => buildI18n(lang, setLang), [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within LanguageProvider");
  return ctx;
}
