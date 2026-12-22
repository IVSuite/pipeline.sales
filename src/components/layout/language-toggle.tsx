"use client";

import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/language-provider";

/** Shows the language you can switch TO: "العربية" in English mode, "English" in Arabic mode. */
export function LanguageToggle({ className }: { className?: string }) {
  const { t, toggleLang, lang } = useI18n();
  return (
    <button
      type="button"
      onClick={toggleLang}
      aria-label={t("lang.switchAria")}
      title={t("lang.switchAria")}
      lang={lang === "ar" ? "en" : "ar"}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-lg border border-border px-3 text-sm font-medium text-muted-foreground hover:bg-surface-muted hover:text-foreground",
        className
      )}
    >
      <Languages className="h-4 w-4" />
      {t("lang.switchTo")}
    </button>
  );
}
