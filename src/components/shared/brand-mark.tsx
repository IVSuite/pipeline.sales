"use client";

import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n/language-provider";

const MARK_SIZE = { sm: "text-lg", md: "text-2xl", lg: "text-5xl" };

export function BrandMark({
  layout = "inline",
  size = "md",
  className,
}: {
  layout?: "inline" | "stacked";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const { t, lang } = useI18n();
  return (
    <div
      className={cn(
        layout === "inline" ? "flex items-center gap-2.5" : "flex flex-col items-center",
        className
      )}
    >
      <span className={cn("font-serif font-bold leading-none tracking-tight text-foreground", MARK_SIZE[size])}>
        IV
      </span>
      <span
        className={cn(
          "font-medium uppercase text-muted-foreground",
          layout === "inline"
            ? "border-s border-border ps-2.5 text-[10px] leading-tight"
            : "mt-3 text-[10px]",
          // Letter-spacing breaks Arabic's joined script, so only track Latin text.
          lang === "ar" ? "text-xs" : layout === "inline" ? "tracking-[0.15em]" : "tracking-[0.3em]"
        )}
      >
        {t("brand.product")}
      </span>
      {layout === "stacked" && (
        <span
          className={cn(
            "mt-2 uppercase text-muted-foreground/80",
            lang === "ar" ? "text-[11px]" : "text-[9px] tracking-[0.18em]"
          )}
        >
          {t("brand.tagline")}
        </span>
      )}
    </div>
  );
}

export function BrandDivider({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-3", className)}>
      <span className="h-px w-8 bg-border" />
      <span className="text-xs text-muted-foreground">✦</span>
      <span className="h-px w-8 bg-border" />
    </div>
  );
}
