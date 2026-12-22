"use client";

/* ---------------------------------------------------------------------------
 * Shown when a signed-in account is not permitted to use the Sales Pipeline.
 *
 * Reached only from proxy.ts, which decides using shared.my_access() on the
 * server. This page renders the reason; it does not evaluate permission itself.
 * ------------------------------------------------------------------------- */

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { BrandMark, BrandDivider } from "@/components/shared/brand-mark";
import { useI18n } from "@/lib/i18n/language-provider";
import type { TKey } from "@/lib/i18n/dictionaries";

// Text lives in the i18n dictionary (denied.*), keyed by the `reason` param.
const MESSAGES: Record<string, { title: TKey; body: TKey }> = {
  pending: { title: "denied.pending.title", body: "denied.pending.body" },
  disabled: { title: "denied.disabled.title", body: "denied.disabled.body" },
  rejected: { title: "denied.rejected.title", body: "denied.rejected.body" },
  "no-app": { title: "denied.noApp.title", body: "denied.noApp.body" },
  unavailable: { title: "denied.unavailable.title", body: "denied.unavailable.body" },
};

function AccessDeniedInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useI18n();
  const reason = params.get("reason") || "no-app";
  const copy = MESSAGES[reason] ?? MESSAGES["no-app"];

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="w-full max-w-sm animate-fade-in rounded-lg border border-border bg-surface p-8 shadow-sm">
      <div className="mb-6 flex flex-col items-center text-center">
        <BrandMark layout="stacked" size="lg" />
        <BrandDivider className="mt-4 mb-1" />
        <h1 className="mt-3 text-base font-semibold text-foreground">{t(copy.title)}</h1>
      </div>
      <p className="text-sm leading-relaxed text-muted-foreground">{t(copy.body)}</p>
      <Button type="button" className="mt-6 w-full" onClick={signOut}>
        {t("auth.signOut")}
      </Button>
    </div>
  );
}

export default function AccessDeniedPage() {
  return (
    <Suspense>
      <AccessDeniedInner />
    </Suspense>
  );
}
